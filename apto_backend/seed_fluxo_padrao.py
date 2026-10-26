# -*- coding: utf-8 -*-
import os
import sys
from datetime import datetime

# Adicionar diretorio src ao path para poder importar os modelos
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from src.main import app
from src.models import db, Empresa, FluxoEtapas, EtapaFluxoModelo, TipoEtapaEnum

def seed_fluxo_padrao():
    print("Iniciando seed do Fluxo Padrao...")
    
    with app.app_context():
        # Buscar todas as empresas
        empresas = Empresa.query.all()
        print(f"Empresas encontradas: {len(empresas)}")
        
        for empresa in empresas:
            # Verificar se ja existe um fluxo com nome 'Fluxo Padrao' para esta empresa
            fluxo_existente = FluxoEtapas.query.filter_by(
                nome="Fluxo Padrao", 
                empresa_id=empresa.id
            ).first()
            
            if fluxo_existente:
                print(f"Empresa {empresa.nome} (ID: {empresa.id}) ja possui o Fluxo Padrao. Pulando...")
                continue
            
            print(f"Criando Fluxo Padrao para: {empresa.nome} (ID: {empresa.id})")
            
            # Criar o Fluxo
            novo_fluxo = FluxoEtapas(
                nome="Fluxo Padrao",
                descricao="Fluxo de etapas padrao para processos seletivos.",
                status="ATIVO",
                empresa_id=empresa.id,
                data_criacao=datetime.utcnow(),
                data_atualizacao=datetime.utcnow()
            )
            
            db.session.add(novo_fluxo)
            db.session.flush() # Para obter o ID do fluxo
            
            # Definir as etapas
            etapas_definicao = [
                {"ordem": 1, "tipo": TipoEtapaEnum.TRIAGEM, "titulo": "Triagem de curriculos", "desc": "Analise inicial dos curriculos dos candidatos."},
                {"ordem": 2, "tipo": TipoEtapaEnum.ENTREVISTA_RH, "titulo": "Entrevista com o RH", "desc": "Primeira conversa tecnica e comportamental com o RH."},
                {"ordem": 3, "tipo": TipoEtapaEnum.ENTREVISTA_GESTOR, "titulo": "Entrevista com o gestor", "desc": "Entrevista tecnica detalhada com o gestor da area."},
                {"ordem": 4, "tipo": TipoEtapaEnum.PROPOSTA, "titulo": "Proposta", "desc": "Apresentacao e negociacao da proposta salarial."},
                {"ordem": 5, "tipo": TipoEtapaEnum.ADMISSAO, "titulo": "Admissao", "desc": "Coleta de documentos e formalizacao da contratacao."}
            ]
            
            for ed in etapas_definicao:
                etapa = EtapaFluxoModelo(
                    fluxo_id=novo_fluxo.id,
                    tipo_etapa=ed["tipo"],
                    ordem=ed["ordem"],
                    titulo=ed["titulo"],
                    descricao=ed["desc"],
                    data_criacao=datetime.utcnow()
                )
                db.session.add(etapa)
            
            print(f"Fluxo Padrao criado com sucesso para a empresa {empresa.nome}.")
        
    try:
        with app.app_context():
            db.session.commit()
            print("Seed concluido com sucesso!")
    except Exception as e:
        with app.app_context():
            db.session.rollback()
        print(f"Erro ao commitar alteracoes: {e}")

if __name__ == "__main__":
    seed_fluxo_padrao()
