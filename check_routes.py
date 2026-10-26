
import sys
import os

# Add src to path
sys.path.append(os.getcwd())

from src.main import app

for rule in app.url_map.iter_rules():
    print(f"{rule.endpoint}: {rule.rule} [{', '.join(rule.methods)}]")
