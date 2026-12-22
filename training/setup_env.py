"""Bootstrap a workspace-only interpreter for VS Code on Windows, Linux or macOS."""

import os, sys, venv, subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
if sys.version_info < (3, 11):
    raise SystemExit(
        "Select a Python 3.11 or 3.12 interpreter in VS Code for training."
    )
env = root / ".venv"
exe = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
if not exe.exists():
    venv.create(env, with_pip=True)
subprocess.check_call(
    [str(exe), "-m", "pip", "install", "-r", str(root / "training/requirements.txt")]
)
subprocess.check_call([str(exe), str(root / "training/train.py"), "check"])
print("Ready. Select Kaal's .venv interpreter for Run Python File.")
