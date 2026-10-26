#!/usr/bin/env python
"""
Script para testar o parsing de data
"""
from datetime import datetime, date

# Simular o que o frontend envia
data_frontend = "2025-12-27"

# Parse como o backend faz
data_parsed = datetime.strptime(data_frontend, '%Y-%m-%d').date()

print(f"Frontend envia: {data_frontend}")
print(f"Backend faz parse para: {data_parsed}")
print(f"Tipo: {type(data_parsed)}")
print(f"String ISO: {data_parsed.isoformat()}")

# Testar se há diferença de fuso
print(f"\nTest: data_parsed == datetime(2025, 12, 27).date(): {data_parsed == datetime(2025, 12, 27).date()}")
