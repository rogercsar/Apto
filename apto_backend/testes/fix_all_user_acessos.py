#!/usr/bin/env python3
"""Garantir que TODOS os usuários têm acesso às suas empresas"""

from app import app, db
from src.models import Usuario, UsuarioEmpresaAcesso, Empresa

with app.app_context():
    print("\n" + "="*80)
    print("GARANTINDO ACESSOS DE EMPRESA PARA TODOS OS USUÁRIOS")
    print("="*80)
    
    usuarios = Usuario.query.all()
    print(f"\n[1] Total de usuários: {len(usuarios)}")
    
    count_adicionado = 0
    for u in usuarios:
        acessos_existentes = UsuarioEmpresaAcesso.query.filter_by(usuario_id=u.id).all()
        acessos_ids = {a.empresa_id for a in acessos_existentes}
        
        print(f"\n  [{u.id}] {u.nome} (empresa_id={u.empresa_id}, empresa_filial_id={u.empresa_filial_id})")
        print(f"      Acessos existentes: {len(acessos_ids)} → {acessos_ids if acessos_ids else 'NENHUM'}")
        
        # IDs que o usuário deveria ter acesso
        empresa_ids_esperado = set()
        if u.empresa_id:
            empresa_ids_esperado.add(u.empresa_id)
        if u.empresa_filial_id:
            empresa_ids_esperado.add(u.empresa_filial_id)
        
        # Adicionar acessos faltantes
        for empresa_id in empresa_ids_esperado:
            if empresa_id not in acessos_ids:
                empresa = Empresa.query.get(empresa_id)
                try:
                    acesso = UsuarioEmpresaAcesso(usuario_id=u.id, empresa_id=empresa_id)
                    db.session.add(acesso)
                    print(f"      ✓ + Acesso adicionado: empresa_id={empresa_id} ({empresa.nome if empresa else 'INVÁLIDO'})")
                    count_adicionado += 1
                except Exception as e:
                    print(f"      ✗ Erro ao adicionar: {e}")
    
    # Salvar
    if count_adicionado > 0:
        try:
            db.session.commit()
            print(f"\n[2] ✓ {count_adicionado} acessos adicionados com sucesso")
        except Exception as e:
            db.session.rollback()
            print(f"\n[2] ✗ Erro ao salvar: {e}")
    else:
        print(f"\n[2] Nenhum acesso precisava ser adicionado")
    
    # Verificação final
    print("\n[3] VERIFICAÇÃO FINAL:")
    for u in Usuario.query.all():
        count = UsuarioEmpresaAcesso.query.filter_by(usuario_id=u.id).count()
        print(f"    User {u.id} ({u.nome}): {count} acessos")
    
    print("\n" + "="*80)
