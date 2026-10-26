#!/usr/bin/env python3
"""
Script para verificar se as empresas foram populadas corretamente
"""

if __name__ == '__main__':
    from app import app, db
    from src.models import Usuario, Empresa, UsuarioEmpresaAcesso
    
    with app.app_context():
        print("\n" + "="*80)
        print("VERIFICAÇÃO FINAL - DADOS DE EMPRESA")
        print("="*80)
        
        # 1. Usuários e seus acessos
        usuarios = Usuario.query.all()
        print(f"\n[USUÁRIOS] Total: {len(usuarios)}")
        
        total_acessos_esperados = 0
        for u in usuarios:
            acessos = UsuarioEmpresaAcesso.query.filter_by(usuario_id=u.id).all()
            empresa_ids = [a.empresa_id for a in acessos]
            total_acessos_esperados += len(acessos)
            
            print(f"\n  {u.nome} (ID={u.id}, Email={u.email})")
            print(f"    empresa_id: {u.empresa_id}")
            print(f"    empresa_filial_id: {u.empresa_filial_id}")
            print(f"    Acessos BD: {len(acessos)} → IDs: {empresa_ids}")
        
        # 2. Total de acessos
        total_acessos_bd = UsuarioEmpresaAcesso.query.count()
        print(f"\n[ACESSOS] Total em UsuarioEmpresaAcesso: {total_acessos_bd}")
        
        # 3. Empresas
        empresas = Empresa.query.all()
        print(f"\n[EMPRESAS] Total: {len(empresas)}")
        for e in empresas:
            print(f"  - ID={e.id}, Nome={e.nome}, Tipo={e.tipo}")
        
        # 4. Simular o que o endpoint faz
        print("\n" + "-"*80)
        print("SIMULANDO ENDPOINT /usuario/acessos/empresas")
        print("-"*80)
        
        # Pegar primeiro usuário (simulando um login)
        primeiro_usuario = Usuario.query.first()
        if primeiro_usuario:
            print(f"\nSimulando chamada para usuário: {primeiro_usuario.nome}")
            
            # Buscar todas as empresas do usuário via UsuarioEmpresaAcesso
            acessos = db.session.query(UsuarioEmpresaAcesso).filter_by(
                usuario_id=primeiro_usuario.id
            ).all()
            
            print(f"Acessos encontrados: {len(acessos)}")
            for acesso in acessos:
                empresa = db.session.query(Empresa).filter_by(id=acesso.empresa_id).first()
                if empresa:
                    print(f"  ✓ ID={acesso.empresa_id}: {empresa.nome}")
                else:
                    print(f"  ✗ ID={acesso.empresa_id}: EMPRESA NÃO ENCONTRADA")
            
            # Fallback: sempre incluir empresa base do usuário se existir
            if primeiro_usuario.empresa_id:
                empresa_existente = next((a.empresa_id for a in acessos if a.empresa_id == primeiro_usuario.empresa_id), None)
                if not empresa_existente:
                    empresa = db.session.query(Empresa).filter_by(id=primeiro_usuario.empresa_id).first()
                    if empresa:
                        print(f"  [FALLBACK] Adicionando empresa base: ID={empresa.id}: {empresa.nome}")
            
            # Mostrar resposta
            empresas_resposta = []
            for acesso in acessos:
                empresa = db.session.query(Empresa).filter_by(id=acesso.empresa_id).first()
                if empresa:
                    empresas_resposta.append({
                        'id': empresa.id,
                        'nome': empresa.nome,
                        'cnpj': empresa.cnpj if hasattr(empresa, 'cnpj') else None
                    })
            
            if primeiro_usuario.empresa_id and primeiro_usuario.empresa_id not in [e['id'] for e in empresas_resposta]:
                empresa_base = db.session.query(Empresa).filter_by(id=primeiro_usuario.empresa_id).first()
                if empresa_base:
                    empresas_resposta.append({
                        'id': empresa_base.id,
                        'nome': empresa_base.nome,
                        'cnpj': empresa_base.cnpj if hasattr(empresa_base, 'cnpj') else None
                    })
            
            print(f"\nResposta JSON que seria retornada:")
            print(f"  'empresas': {empresas_resposta}")
            print(f"  'total': {len(empresas_resposta)}")
        
        print("\n" + "="*80)
