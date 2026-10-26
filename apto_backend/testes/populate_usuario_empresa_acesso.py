#!/usr/bin/env python3
"""
Script para aplicar migration e popular UsuarioEmpresaAcesso
"""

if __name__ == '__main__':
    from app import app, db
    from src.models import Usuario, Empresa, UsuarioEmpresaAcesso
    from flask_migrate import upgrade
    
    with app.app_context():
        print("\n" + "="*80)
        print("APLICANDO MIGRATIONS E POPULANDO USUARIO_EMPRESA_ACESSO")
        print("="*80)
        
        # 1. Aplicar migration do ENUM
        print("\n[1] Aplicando migration do ENUM UNIDADE...")
        try:
            upgrade()
            print("✓ Migration aplicada com sucesso")
        except Exception as e:
            print(f"✗ Erro ao aplicar migration: {e}")
        
        # 2. Buscar todos os usuários
        print("\n[2] Carregando usuários...")
        usuarios = Usuario.query.all()
        print(f"✓ {len(usuarios)} usuários encontrados")
        
        # 3. Para cada usuário, garantir UsuarioEmpresaAcesso
        print("\n[3] Populando UsuarioEmpresaAcesso...")
        
        for usuario in usuarios:
            print(f"\n  [USUARIO] {usuario.nome} (ID={usuario.id}, Email={usuario.email})")
            
            # IDs de empresa que este usuário deve ter acesso
            empresa_ids = set()
            
            # Add empresa_id (empresa-mãe)
            if usuario.empresa_id:
                empresa_ids.add(usuario.empresa_id)
                empresa = Empresa.query.get(usuario.empresa_id)
                print(f"    - empresa_id={usuario.empresa_id}: {empresa.nome if empresa else 'N/A'}")
            
            # Add empresa_filial_id (filial/unidade)
            if usuario.empresa_filial_id:
                empresa_ids.add(usuario.empresa_filial_id)
                empresa = Empresa.query.get(usuario.empresa_filial_id)
                print(f"    - empresa_filial_id={usuario.empresa_filial_id}: {empresa.nome if empresa else 'N/A'}")
            
            # Verificar acessos existentes
            acessos_existentes = db.session.query(UsuarioEmpresaAcesso.empresa_id).filter_by(
                usuario_id=usuario.id
            ).all()
            acessos_ids = {a[0] for a in acessos_existentes}
            
            if acessos_ids:
                print(f"    Acessos existentes: {acessos_ids}")
            
            # Adicionar acessos faltantes
            for empresa_id in empresa_ids:
                if empresa_id not in acessos_ids:
                    try:
                        acesso = UsuarioEmpresaAcesso(
                            usuario_id=usuario.id,
                            empresa_id=empresa_id
                        )
                        db.session.add(acesso)
                        print(f"    ✓ Adicionado acesso a empresa_id={empresa_id}")
                    except Exception as e:
                        print(f"    ✗ Erro ao adicionar acesso: {e}")
        
        # 4. Commit
        print("\n[4] Salvando alterações...")
        try:
            db.session.commit()
            print("✓ Dados salvos com sucesso")
        except Exception as e:
            db.session.rollback()
            print(f"✗ Erro ao salvar: {e}")
        
        # 5. Verificação final
        print("\n[5] Verificação final...")
        total_acessos = UsuarioEmpresaAcesso.query.count()
        print(f"✓ Total de registros UsuarioEmpresaAcesso: {total_acessos}")
        
        for usuario in Usuario.query.all():
            count = UsuarioEmpresaAcesso.query.filter_by(usuario_id=usuario.id).count()
            acessos = UsuarioEmpresaAcesso.query.filter_by(usuario_id=usuario.id).all()
            empresa_ids = [a.empresa_id for a in acessos]
            print(f"  {usuario.nome}: {count} acesso(s) → {empresa_ids}")
        
        print("\n" + "="*80)
