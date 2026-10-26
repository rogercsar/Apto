#!/usr/bin/env python3
"""
Script de diagnóstico para verificar o estado dos dados de empresa
"""

if __name__ == '__main__':
    from app import app, db
    from src.models import Usuario, Empresa, UsuarioEmpresaAcesso
    
    with app.app_context():
        print("\n" + "="*80)
        print("DIAGNÓSTICO DE ACESSO A EMPRESAS")
        print("="*80)
        
        # 1. Total de usuários
        total_usuarios = Usuario.query.count()
        print(f"\n[1] TOTAL DE USUÁRIOS: {total_usuarios}")
        
        # 2. Usuários com empresa_id preenchido
        usuarios_com_empresa = Usuario.query.filter(Usuario.empresa_id != None).count()
        print(f"[2] Usuários com empresa_id: {usuarios_com_empresa}")
        
        # 3. Total de registros UsuarioEmpresaAcesso
        total_acessos = UsuarioEmpresaAcesso.query.count()
        print(f"[3] Total de registros UsuarioEmpresaAcesso: {total_acessos}")
        
        # 4. Total de empresas
        total_empresas = Empresa.query.count()
        print(f"[4] Total de empresas no BD: {total_empresas}")
        
        # 5. Empresas por tipo
        print("\n[5] Empresas por tipo:")
        for tipo in ['MATRIZ', 'FILIAL', 'UNIDADE']:
            count = Empresa.query.filter_by(tipo=tipo).count()
            print(f"    - {tipo}: {count}")
        
        # 6. Detalhes dos usuários
        print("\n[6] DETALHES DOS USUÁRIOS:")
        usuarios = Usuario.query.all()
        for u in usuarios:
            acessos_count = UsuarioEmpresaAcesso.query.filter_by(usuario_id=u.id).count()
            empresa_nome = u.empresa.nome if u.empresa_id and u.empresa else 'N/A'
            print(f"\n  ID={u.id} | Email={u.email}")
            print(f"    Nome: {u.nome}")
            print(f"    Tipo: {u.tipo_usuario.value}")
            print(f"    Empresa Base (empresa_id): {u.empresa_id} ({empresa_nome})")
            print(f"    Empresa Filial (empresa_filial_id): {u.empresa_filial_id}")
            print(f"    Registros em UsuarioEmpresaAcesso: {acessos_count}")
            
            if acessos_count > 0:
                acessos = UsuarioEmpresaAcesso.query.filter_by(usuario_id=u.id).all()
                for acesso in acessos:
                    empresa = Empresa.query.get(acesso.empresa_id)
                    tipo = empresa.tipo if empresa else 'N/A'
                    nome = empresa.nome if empresa else f'ID={acesso.empresa_id} (não encontrada!)'
                    print(f"      > Acesso empresa_id={acesso.empresa_id} ({tipo}): {nome}")
        
        # 7. Verificar inconsistências
        print("\n[7] VERIFICAÇÕES DE INCONSISTÊNCIA:")
        
        # Usuários sem empresa_id
        usuarios_sem_empresa = Usuario.query.filter(Usuario.empresa_id == None).count()
        if usuarios_sem_empresa > 0:
            print(f"    ⚠️  {usuarios_sem_empresa} usuários SEM empresa_id")
        
        # Acessos que referenciam empresas inexistentes
        acessos_invalidos = db.session.query(UsuarioEmpresaAcesso).filter(
            ~db.exists(Empresa.query.filter(Empresa.id == UsuarioEmpresaAcesso.empresa_id))
        ).count()
        if acessos_invalidos > 0:
            print(f"    ⚠️  {acessos_invalidos} registros com empresa_id inválido")
        
        # Usuários com empresa_id pero empresa não existe
        usuarios_empresa_invalida = Usuario.query.filter(
            Usuario.empresa_id != None,
            ~db.exists(Empresa.query.filter(Empresa.id == Usuario.empresa_id))
        ).count()
        if usuarios_empresa_invalida > 0:
            print(f"    ⚠️  {usuarios_empresa_invalida} usuários com empresa_id inválido")
        
        if usuarios_sem_empresa == 0 and acessos_invalidos == 0 and usuarios_empresa_invalida == 0:
            print("    ✓ Nenhuma inconsistência encontrada")
        
        print("\n" + "="*80)
