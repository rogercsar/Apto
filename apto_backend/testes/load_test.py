"""
Teste de Carga - SkillSet RH Backend
=====================================
Ferramenta: Locust (https://locust.io)

Instalação:
    pip install locust

Execução (interface web):
    locust -f load_test.py --host=http://localhost:5000
    Acesse: http://localhost:8089

Execução sem interface (modo headless):
    locust -f load_test.py --host=http://localhost:5000 --headless -u 50 -r 5 --run-time 2m

Parâmetros:
    -u  = total de usuários simultâneos
    -r  = usuários novos por segundo (ramp-up)
    --run-time = duração do teste

Cenários de teste sugeridos:
    - Leve:    10 users,  r=2, 1 min
    - Médio:   50 users,  r=5, 3 min
    - Pesado: 100 users, r=10, 5 min
    - Stress:  200 users, r=20, 5 min
"""

import random
import json
from locust import HttpUser, task, between, events

# -------------------------------------------------------
# Credenciais de teste — ajuste para usuários reais do DB
# -------------------------------------------------------
USUARIOS_TESTE = [
    {"email": "admin@clinica.com", "senha": "admin123"},
    {"email": "eliane@skillset.com",   "senha": "admin123"},
    # Adicione mais usuários de teste aqui para simular empresas diferentes
]

# Base URL da API (sobrescrita pelo --host do locust)
BASE_API = "/api"


class UsuarioATS(HttpUser):
    """
    Simula um usuário do módulo ATS navegando pelo sistema.
    Intervalo entre requests: 1 a 3 segundos (comportamento humano realista).
    """
    wait_time = between(1, 3)
    token = None
    empresa_id = None
    vaga_ids = []
    candidato_ids = []

    def on_start(self):
        """Executado quando o usuário virtual inicia — faz login."""
        creds = random.choice(USUARIOS_TESTE)
        resp = self.client.post(
            f"{BASE_API}/auth/login",
            json=creds,
            name="POST /auth/login",
        )
        if resp.status_code == 200:
            data = resp.json()
            self.token = data.get("token")
            usuario = data.get("usuario", {})
            self.empresa_id = usuario.get("empresa_id")
        else:
            # Se login falhar, para o usuário virtual
            self.token = None

    def _headers(self):
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    # ----------------------------------------------------------
    # Endpoints mais acessados (peso maior = chamados com mais frequência)
    # ----------------------------------------------------------

    @task(5)
    def listar_vagas(self):
        """Lista de vagas — endpoint mais acessado do ATS."""
        self.client.get(
            f"{BASE_API}/vagas",
            headers=self._headers(),
            name="GET /vagas",
        )

    @task(5)
    def dashboard_ats(self):
        """Dashboard ATS — chamado a cada navegação."""
        self.client.get(
            f"{BASE_API}/dashboard-ats",
            headers=self._headers(),
            name="GET /dashboard-ats",
        )

    @task(4)
    def listar_candidatos(self):
        """Lista de candidatos."""
        self.client.get(
            f"{BASE_API}/candidatos",
            headers=self._headers(),
            name="GET /candidatos",
        )

    @task(3)
    def listar_empresas(self):
        """Lista de empresas — admin navega com frequência."""
        self.client.get(
            f"{BASE_API}/empresas",
            headers=self._headers(),
            name="GET /empresas",
        )

    @task(3)
    def listar_unidades(self):
        """Lista de unidades."""
        params = f"?empresa_id={self.empresa_id}" if self.empresa_id else ""
        self.client.get(
            f"{BASE_API}/unidades{params}",
            headers=self._headers(),
            name="GET /unidades",
        )

    @task(3)
    def listar_etapas(self):
        """Etapas de processo."""
        self.client.get(
            f"{BASE_API}/etapas-processo",
            headers=self._headers(),
            name="GET /etapas-processo",
        )

    @task(2)
    def listar_fluxos(self):
        """Fluxos de etapas."""
        self.client.get(
            f"{BASE_API}/fluxos-etapas",
            headers=self._headers(),
            name="GET /fluxos-etapas",
        )

    @task(2)
    def listar_avaliacoes(self):
        """Listagem de avaliações."""
        self.client.get(
            f"{BASE_API}/avaliacoes",
            headers=self._headers(),
            name="GET /avaliacoes",
        )

    @task(2)
    def listar_usuarios(self):
        """Listagem de usuários."""
        self.client.get(
            f"{BASE_API}/usuarios",
            headers=self._headers(),
            name="GET /usuarios",
        )

    @task(1)
    def detalhe_vaga(self):
        """Abre detalhe de uma vaga específica."""
        # Pega todas as vagas e abre uma aleatória
        resp = self.client.get(
            f"{BASE_API}/vagas",
            headers=self._headers(),
            name="GET /vagas (para detalhe)",
        )
        if resp.status_code == 200:
            vagas = resp.json()
            if isinstance(vagas, list) and vagas:
                vaga = random.choice(vagas)
                vaga_id = vaga.get("id")
                if vaga_id:
                    self.client.get(
                        f"{BASE_API}/vagas/{vaga_id}",
                        headers=self._headers(),
                        name="GET /vagas/:id",
                    )

    @task(1)
    def candidatos_da_vaga(self):
        """Candidatos de uma vaga — endpoint com query pesada."""
        resp = self.client.get(
            f"{BASE_API}/vagas",
            headers=self._headers(),
            name="GET /vagas (para candidatos)",
        )
        if resp.status_code == 200:
            vagas = resp.json()
            if isinstance(vagas, list) and vagas:
                vaga = random.choice(vagas)
                vaga_id = vaga.get("id")
                if vaga_id:
                    self.client.get(
                        f"{BASE_API}/vagas/{vaga_id}/candidatos",
                        headers=self._headers(),
                        name="GET /vagas/:id/candidatos",
                    )


class UsuarioSaude(HttpUser):
    """
    Simula um profissional de saúde usando o módulo clínico.
    Acessa pacientes, checklists e planos terapêuticos.
    """
    wait_time = between(2, 5)
    token = None

    def on_start(self):
        creds = random.choice(USUARIOS_TESTE)
        resp = self.client.post(
            f"{BASE_API}/auth/login",
            json=creds,
            name="POST /auth/login",
        )
        if resp.status_code == 200:
            self.token = resp.json().get("token")

    def _headers(self):
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    @task(5)
    def listar_pacientes(self):
        self.client.get(
            f"{BASE_API}/pacientes",
            headers=self._headers(),
            name="GET /pacientes",
        )

    @task(4)
    def listar_profissionais(self):
        self.client.get(
            f"{BASE_API}/profissionais",
            headers=self._headers(),
            name="GET /profissionais",
        )

    @task(3)
    def listar_planos(self):
        self.client.get(
            f"{BASE_API}/planos-terapeuticos",
            headers=self._headers(),
            name="GET /planos-terapeuticos",
        )

    @task(3)
    def listar_checklists(self):
        self.client.get(
            f"{BASE_API}/checklist-diario",
            headers=self._headers(),
            name="GET /checklist-diario",
        )

    @task(2)
    def listar_agenda(self):
        self.client.get(
            f"{BASE_API}/agenda",
            headers=self._headers(),
            name="GET /agenda",
        )

    @task(1)
    def listar_formularios(self):
        self.client.get(
            f"{BASE_API}/formularios",
            headers=self._headers(),
            name="GET /formularios",
        )


# ----------------------------------------------------------
# Relatório customizado no terminal ao finalizar
# ----------------------------------------------------------
@events.quitting.add_listener
def on_quitting(environment, **kwargs):
    print("\n" + "="*60)
    print("RESUMO DO TESTE DE CARGA")
    print("="*60)
    stats = environment.stats
    print(f"Total de requests: {stats.total.num_requests}")
    print(f"Falhas: {stats.total.num_failures}")
    print(f"Taxa de falha: {stats.total.fail_ratio * 100:.1f}%")
    print(f"RPS médio: {stats.total.current_rps:.1f}")
    print(f"Latência média: {stats.total.avg_response_time:.0f}ms")
    print(f"Latência P95: {stats.total.get_response_time_percentile(0.95):.0f}ms")
    print(f"Latência P99: {stats.total.get_response_time_percentile(0.99):.0f}ms")
    print("="*60)
