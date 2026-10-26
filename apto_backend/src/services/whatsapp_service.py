"""
Serviço de integração com a Evolution API para gerenciamento de instâncias WhatsApp.
Suporta envio em lote de até 5000 mensagens com intervalo configurável entre lotes.
"""
import os
import re
import requests
import logging
import random
import threading
import time
from datetime import datetime
from src.models import db
from src.models.whatsapp_instancia import WhatsAppInstancia, WhatsAppMessageQueue, WhatsAppMessageHistory


EVOLUTION_API_URL = os.environ.get('EVOLUTION_API_URL', '')
EVOLUTION_API_KEY = os.environ.get('EVOLUTION_API_KEY', '')
EVOLUTION_API_SECRET = os.environ.get('EVOLUTIONAPI_API_SECRET', '')

logger = logging.getLogger(__name__)


def _headers():
    return {'apikey': EVOLUTION_API_KEY, 'Content-Type': 'application/json'}


def _formatar_telefone(numero: str) -> str:
    """Remove não-dígitos e garante DDI 55 (Brasil)."""
    limpo = re.sub(r'\D', '', numero)
    if not limpo.startswith('55'):
        limpo = '55' + limpo
    return limpo


# ---------------------------------------------------------------------------
# Funções de API da Evolution
# ---------------------------------------------------------------------------

def criar_instancia(instance_name: str, numero: str, integration: str = 'WHATSAPP-BAILEYS', qrcode: bool = True) -> dict:
    """Cria uma nova instância na Evolution API."""
    if not instance_name or not numero:
        raise ValueError('instance_name e numero são obrigatórios')
    if not EVOLUTION_API_URL or not EVOLUTION_API_KEY:
        raise RuntimeError('EVOLUTION_API_URL e EVOLUTION_API_KEY devem estar configurados')

    url = f'{EVOLUTION_API_URL}/instance/create'
    body = {
        'instanceName': instance_name,
        'token': EVOLUTION_API_SECRET,
        'number': numero,
        'integration': integration,
        'qrcode': qrcode,
    }
    resp = requests.post(url, json=body, headers=_headers(), timeout=15)
    resp.raise_for_status()
    return resp.json()


def conectar_instancia(instance_name: str) -> dict:
    """Solicita conexão/QR Code de uma instância existente."""
    url = f'{EVOLUTION_API_URL}/instance/connect/{instance_name}'
    resp = requests.get(url, headers=_headers(), timeout=15)
    resp.raise_for_status()
    return resp.json()


def deletar_instancia(instance_name: str) -> None:
    """Remove uma instância da Evolution API."""
    url = f'{EVOLUTION_API_URL}/instance/delete/{instance_name}'
    resp = requests.delete(url, headers=_headers(), timeout=15)
    if resp.status_code == 404:
        return  # já não existe, tratar como sucesso
    resp.raise_for_status()


def buscar_dados_instancia(instance_name: str) -> dict:
    """Busca dados e status de conexão de uma instância."""
    url = f'{EVOLUTION_API_URL}/instance/fetchInstances/?instanceName={requests.utils.quote(instance_name)}'
    resp = requests.get(url, headers=_headers(), timeout=15)
    resp.raise_for_status()
    data = resp.json()
    if isinstance(data, list) and data:
        return data[0]
    raise ValueError(f'Instância "{instance_name}" não encontrada na Evolution API')


def enviar_mensagem(instance_name: str, numero: str, texto: str) -> dict:
    """Envia mensagem de texto via instância conectada."""
    numero_formatado = _formatar_telefone(numero)
    url = f'{EVOLUTION_API_URL}/message/sendText/{instance_name}'
    body = {'number': numero_formatado, 'text': texto}
    resp = requests.post(url, json=body, headers=_headers(), timeout=15)
    resp.raise_for_status()
    return resp.json()


def enfileirar_mensagem(empresa_id: int, destino: str, mensagem: str, instance_name: str, candidato_id: int = None) -> WhatsAppMessageQueue:
    """Enfileira uma mensagem WhatsApp para processamento em background."""
    if not instance_name:
        raise ValueError('instance_name é obrigatório para enfileirar mensagem')

    queue_entry = WhatsAppMessageQueue(
        instance_name=instance_name,
        empresa_id=empresa_id,
        destination=destino,
        message=mensagem,
        candidato_id=candidato_id,
        status='pending'
    )
    db.session.add(queue_entry)
    db.session.commit()
    return queue_entry


# ---------------------------------------------------------------------------
# Helpers de banco de dados
# ---------------------------------------------------------------------------

def _salvar_historico_e_remover(msg: WhatsAppMessageQueue, erro: str = None) -> None:
    """
    Persiste o resultado no histórico e remove da fila.
    Chame sempre dentro de um app_context ativo.
    """
    hist = WhatsAppMessageHistory(
        instance_name=msg.instance_name,
        empresa_id=msg.empresa_id,
        destination=msg.destination,
        message=msg.message,
        sent_at=datetime.utcnow(),
        instance_number=msg.instance_name,
        error=erro,
        candidato_id=msg.candidato_id,
    )
    db.session.add(hist)
    db.session.delete(msg)
    db.session.commit()


# ---------------------------------------------------------------------------
# Manager principal
# ---------------------------------------------------------------------------

class WhatsAppPollerManager:
    """
    Gerenciador de polling e envio em lote para instâncias WhatsApp.

    Fluxo de lote (5 000 mensagens de 100 em 100):
      1. Chame start_batch_send(instance_name, batch_size=100, pause_seconds=60)
      2. O worker busca 100 mensagens pendentes, envia uma a uma (com delay
         humanizado), dorme pause_seconds e repete até a fila zerar.
      3. O polling normal fica *pausado* enquanto o batch estiver ativo para
         evitar concorrência na mesma fila.
    """

    def __init__(self):
        self._pollers: dict[str, threading.Event] = {}       # instance_name -> stop_event
        self._batch_threads: dict[str, tuple] = {}           # instance_name -> (thread, stop_event)
        self._batch_pause_events: dict[str, threading.Event] = {}  # polling pausado durante batch
        self._lock = threading.Lock()
        self._app = None

    # ------------------------------------------------------------------
    # Inicialização
    # ------------------------------------------------------------------

    def init_app(self, app):
        self._app = app
        import sys
        is_cli = any(arg in sys.argv for arg in ['db', 'migrate', 'upgrade', 'heads', 'current', 'stamp', 'history'])
        if is_cli:
            return
        threading.Thread(target=self.start_all, daemon=True, name="whatsApp-polling-init").start()

    def start_all(self):
        with self._app.app_context():
            try:
                instances = WhatsAppInstancia.query.all()
                for inst in instances:
                    self.add_instance(inst.instance_name)
            except Exception as e:
                logger.error(f"[WhatsAppPoller] Erro ao iniciar pollers: {e}")

    # ------------------------------------------------------------------
    # Controle de polling contínuo
    # ------------------------------------------------------------------

    def add_instance(self, instance_name: str):
        if not instance_name:
            return
        with self._lock:
            if instance_name in self._pollers:
                return
            stop_event = threading.Event()
            pause_event = threading.Event()   # set = pausado
            self._pollers[instance_name] = stop_event
            self._batch_pause_events[instance_name] = pause_event

        thread = threading.Thread(
            target=self._poll_loop,
            args=(instance_name, stop_event, pause_event),
            daemon=True,
            name=f"whatsApp-poll-{instance_name}",
        )
        thread.start()

    def remove_instance(self, instance_name: str):
        if not instance_name:
            return
        with self._lock:
            stop_event = self._pollers.pop(instance_name, None)
            self._batch_pause_events.pop(instance_name, None)
            if stop_event:
                stop_event.set()

    def _poll_loop(self, instance_name: str, stop_event: threading.Event, pause_event: threading.Event):
        logger.info(f"[WhatsAppPoller] Polling iniciado para: {instance_name}")
        delay = 1.0

        while not stop_event.is_set():
            # Fica dormindo enquanto batch estiver ativo
            if pause_event.is_set():
                stop_event.wait(5.0)
                continue

            try:
                with self._app.app_context():
                    messages = (
                        WhatsAppMessageQueue.query
                        .filter_by(instance_name=instance_name, status='pending')
                        .order_by(WhatsAppMessageQueue.created_at.asc())
                        .limit(10)
                        .all()
                    )

                    if not messages:
                        delay = min(delay * 2, 60.0)
                    else:
                        delay = 0.5
                        for msg in messages:
                            if stop_event.is_set() or pause_event.is_set():
                                break
                            self._process_single(msg)

                stop_event.wait(delay)
            except Exception as e:
                logger.error(f"[WhatsAppPoller] Erro no polling {instance_name}: {e}")
                stop_event.wait(5.0)

        logger.info(f"[WhatsAppPoller] Polling finalizado para: {instance_name}")

    # ------------------------------------------------------------------
    # Envio individual (compartilhado entre polling e batch)
    # ------------------------------------------------------------------

    def _process_single(self, msg: WhatsAppMessageQueue) -> bool:
        """
        Envia uma mensagem e persiste o resultado.
        Retorna True em sucesso, False em falha.
        Deve ser chamado dentro de um app_context ativo.
        """
        # Delay humanizado: 500–1500 ms entre mensagens
        time.sleep(random.uniform(0.5, 5.0))

        try:
            enviar_mensagem(msg.instance_name, msg.destination, msg.message)
            _salvar_historico_e_remover(msg, erro=None)
            logger.info(f"[WhatsApp] ✓ Enviado para {msg.destination}")
            return True
        except Exception as e:
            logger.error(f"[WhatsApp] ✗ Falha ao enviar para {msg.destination}: {e}")
            try:
                _salvar_historico_e_remover(msg, erro=str(e))
            except Exception as db_err:
                logger.error(f"[WhatsApp] Erro ao salvar falha no DB: {db_err}")
                db.session.rollback()
            return False

    # ------------------------------------------------------------------
    # Batch sender — processa a fila em lotes com pausa entre eles
    # ------------------------------------------------------------------

    def start_batch_send(
        self,
        instance_name: str,
        batch_size: int = 100,
        pause_seconds: int = 900,
    ) -> bool:
        """
        Inicia o envio em lote para `instance_name`.

        Parâmetros
        ----------
        instance_name : str
            Nome da instância WhatsApp.
        batch_size : int
            Número de mensagens por lote (padrão 100).
        pause_seconds : int
            Segundos de pausa entre lotes (padrão 900).

        Retorna True se o batch foi iniciado, False se já estava rodando.
        """
        if not instance_name:
            return False

        with self._lock:
            if instance_name in self._batch_threads:
                logger.info(f"[WhatsAppBatch] Já em execução para {instance_name}")
                return False

            stop_event = threading.Event()
            thread = threading.Thread(
                target=self._batch_loop,
                args=(instance_name, batch_size, pause_seconds, stop_event),
                daemon=True,
                name=f"whatsApp-batch-{instance_name}",
            )
            self._batch_threads[instance_name] = (thread, stop_event)

            # Pausa o polling normal para não concorrer com o batch
            pause_event = self._batch_pause_events.get(instance_name)
            if pause_event:
                pause_event.set()

            thread.start()
            logger.info(
                f"[WhatsAppBatch] Iniciado para {instance_name} | "
                f"lote={batch_size} | pausa={pause_seconds}s"
            )
            return True

    def stop_batch_send(self, instance_name: str):
        """Para o batch sender e retoma o polling normal."""
        with self._lock:
            pair = self._batch_threads.pop(instance_name, None)
            if pair:
                _, stop_event = pair
                stop_event.set()
                logger.info(f"[WhatsAppBatch] Sinalizado para parar: {instance_name}")

    def get_batch_status(self, instance_name: str) -> dict:
        """
        Retorna informações sobre o batch em execução.
        Útil para expor em uma rota de status da API.
        """
        with self._lock:
            running = instance_name in self._batch_threads

        pending_count = 0
        try:
            with self._app.app_context():
                pending_count = WhatsAppMessageQueue.query.filter_by(
                    instance_name=instance_name, status='pending'
                ).count()
        except Exception:
            pass

        return {
            'instance_name': instance_name,
            'batch_running': running,
            'pending_messages': pending_count,
        }

    # ------------------------------------------------------------------
    # Loop interno do batch
    # ------------------------------------------------------------------

    def _batch_loop(
        self,
        instance_name: str,
        batch_size: int,
        pause_seconds: int,
        stop_event: threading.Event,
    ):
        lote_num = 0
        total_enviadas = 0
        total_falhas = 0

        try:
            while not stop_event.is_set():
                with self._app.app_context():
                    messages = (
                        WhatsAppMessageQueue.query
                        .filter_by(instance_name=instance_name, status='pending')
                        .order_by(WhatsAppMessageQueue.created_at.asc())
                        .limit(batch_size)
                        .all()
                    )

                    if not messages:
                        logger.info(
                            f"[WhatsAppBatch] Fila vazia para {instance_name}. "
                            f"Total: {total_enviadas} enviadas, {total_falhas} falhas."
                        )
                        break

                    lote_num += 1
                    lote_ok = 0
                    lote_fail = 0

                    logger.info(
                        f"[WhatsAppBatch] Lote #{lote_num} | "
                        f"{len(messages)} mensagens | instância={instance_name}"
                    )

                    for msg in messages:
                        if stop_event.is_set():
                            logger.info(f"[WhatsAppBatch] Interrompido no lote #{lote_num}")
                            break
                        if self._process_single(msg):
                            lote_ok += 1
                        else:
                            lote_fail += 1

                    total_enviadas += lote_ok
                    total_falhas += lote_fail

                    logger.info(
                        f"[WhatsAppBatch] Lote #{lote_num} concluído | "
                        f"✓ {lote_ok} enviadas, ✗ {lote_fail} falhas | "
                        f"Acumulado: {total_enviadas} enviadas, {total_falhas} falhas"
                    )

                # Se recebeu menos que batch_size, a fila foi drenada
                if len(messages) < batch_size:
                    logger.info(
                        f"[WhatsAppBatch] Último lote processado. "
                        f"Finalizando. Total: {total_enviadas} enviadas, {total_falhas} falhas."
                    )
                    break

                if stop_event.is_set():
                    break

                # Pausa entre lotes
                logger.info(
                    f"[WhatsAppBatch] Aguardando {pause_seconds}s antes do próximo lote..."
                )
                stop_event.wait(pause_seconds)

        except Exception as e:
            logger.error(f"[WhatsAppBatch] Erro inesperado para {instance_name}: {e}")
        finally:
            # Limpa o registro e retoma o polling normal
            with self._lock:
                self._batch_threads.pop(instance_name, None)
                pause_event = self._batch_pause_events.get(instance_name)
                if pause_event:
                    pause_event.clear()  # retoma polling

            logger.info(f"[WhatsAppBatch] Batch finalizado para {instance_name}")


# Singleton global
whatsapp_poller = WhatsAppPollerManager()