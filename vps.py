import ctypes
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request

HOST = "127.0.0.1"
PORT = 8787
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CLOUDFLARED_PATH = os.path.join(BASE_DIR, "cloudflared.exe")
CLOUDFLARED_URL = (
    "https://github.com/cloudflare/cloudflared/releases/latest/download/"
    "cloudflared-windows-amd64.exe"
)
STATE_FILE = os.path.join(BASE_DIR, "agent_endpoint.json")
REQUIRED_MODULES = {
    "fastapi": "fastapi",
    "uvicorn": "uvicorn[standard]",
}


def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def ensure_python_packages():
    missing = [
        pkg for mod, pkg in REQUIRED_MODULES.items()
        if importlib.util.find_spec(mod) is None
    ]
    if not missing:
        print("[OK] Python packages present (fastapi, uvicorn).")
        return

    print(f"[FIX] Installing missing packages: {', '.join(missing)}")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--upgrade", *missing])


def ensure_cloudflared() -> str | None:
    on_path = shutil.which("cloudflared")
    if on_path:
        print(f"[OK] cloudflared found on PATH: {on_path}")
        return on_path

    if os.path.isfile(CLOUDFLARED_PATH) and os.path.getsize(CLOUDFLARED_PATH) > 1_000_000:
        print(f"[OK] cloudflared found: {CLOUDFLARED_PATH}")
        return CLOUDFLARED_PATH

    print("[FIX] Downloading cloudflared-windows-amd64.exe...")
    tmp_path = CLOUDFLARED_PATH + ".download"
    try:
        req = urllib.request.Request(
            CLOUDFLARED_URL,
            headers={"User-Agent": "bootstrap-agent/1.0"},
        )
        with urllib.request.urlopen(req, timeout=60) as resp, open(tmp_path, "wb") as out:
            shutil.copyfileobj(resp, out)
        os.replace(tmp_path, CLOUDFLARED_PATH)
        print(f"[OK] Downloaded cloudflared to {CLOUDFLARED_PATH}")
        return CLOUDFLARED_PATH
    except Exception as exc:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        print(f"[WARN] Could not download cloudflared automatically: {exc}")
        return None


def ensure_firewall_rule():
    if not is_admin():
        print("[SKIP] Not running as Administrator; skipping firewall rule repair.")
        return

    rule_name = "VPS Host Agent 8787"
    check = subprocess.run(
        ["netsh", "advfirewall", "firewall", "show", "rule", f"name={rule_name}"],
        capture_output=True,
        text=True,
    )
    if check.returncode != 0:
        print(f"[FIX] Creating firewall rule '{rule_name}'...")
        subprocess.run(
            [
                "netsh", "advfirewall", "firewall", "add", "rule",
                f"name={rule_name}", "dir=in", "action=allow",
                "protocol=TCP", f"localport={PORT}", "profile=any",
            ],
            check=False,
        )
    else:
        print(f"[OK] Firewall rule '{rule_name}' exists.")


def wait_for_agent(timeout: float = 25.0) -> bool:
    deadline = time.time() + timeout
    urls = [f"http://{HOST}:{PORT}/health", f"http://{HOST}:{PORT}/docs", f"http://{HOST}:{PORT}/"]
    while time.time() < deadline:
        for url in urls:
            try:
                with urllib.request.urlopen(url, timeout=2) as resp:
                    if resp.status < 500:
                        return True
            except Exception:
                pass
        time.sleep(0.5)
    return False


def write_endpoint_state(url: str):
    payload = {"agent_url": url, "updated_at": int(time.time())}
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)


def main():
    ensure_python_packages()
    ensure_firewall_rule()
    cloudflared_bin = ensure_cloudflared()

    agent_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "agent:app", "--host", HOST, "--port", str(PORT)],
        cwd=BASE_DIR,
    )

    tunnel_proc = None
    try:
        if not wait_for_agent():
            raise RuntimeError(f"agent.py did not respond on http://{HOST}:{PORT}")
        print(f"[OK] agent.py is listening on http://{HOST}:{PORT}")

        if cloudflared_bin:
            tunnel_proc = subprocess.Popen(
                [cloudflared_bin, "tunnel", "--url", f"http://{HOST}:{PORT}"],
                cwd=BASE_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )
            for line in tunnel_proc.stdout:
                print(line, end="")
                match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
                if match:
                    url = match.group(0)
                    write_endpoint_state(url)
                    print(f"\n[READY] Tunnel URL saved to {STATE_FILE}: {url}\n")
            tunnel_proc.wait()
        else:
            print("[WARN] Running local agent only; external users cannot reach it without a tunnel/port.")
            agent_proc.wait()
    finally:
        if tunnel_proc and tunnel_proc.poll() is None:
            tunnel_proc.terminate()
        if agent_proc.poll() is None:
            agent_proc.terminate()


if __name__ == "__main__":
    main()
