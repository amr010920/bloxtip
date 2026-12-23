import ctypes
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = 8787
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
AGENT_PATH = os.path.join(BASE_DIR, "agent.py")
PIP_LOG_PATH = os.path.join(BASE_DIR, "pip_install.log")
AGENT_LOG_PATH = os.path.join(BASE_DIR, "agent.log")
CLOUDFLARED_PATH = os.path.join(BASE_DIR, "cloudflared.exe")
CLOUDFLARED_URL = (
    "https://github.com/cloudflare/cloudflared/releases/latest/download/"
    "cloudflared-windows-amd64.exe"
)
STATE_FILE = os.path.join(BASE_DIR, "agent_endpoint.json")

DEFAULT_AGENT_CODE = """import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/", "/health"):
            body = json.dumps({"status": "ok"}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        _ = self.rfile.read(length)
        body = json.dumps({"ok": True, "path": self.path}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        return

ThreadingHTTPServer(("127.0.0.1", 8787), Handler).serve_forever()
"""


def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def ensure_agent_file():
    if os.path.isfile(AGENT_PATH) and os.path.getsize(AGENT_PATH) > 0:
        print(f"[OK] {AGENT_PATH} exists.")
        return

    print(f"[FIX] Creating {AGENT_PATH}...")
    with open(AGENT_PATH, "w", encoding="utf-8") as f:
        f.write(DEFAULT_AGENT_CODE)


def try_pip_install(packages):
    if not packages:
        return
    print(f"[FIX] Trying pip install ({', '.join(packages)}) -> {PIP_LOG_PATH}")
    with open(PIP_LOG_PATH, "w", encoding="utf-8") as log:
        proc = subprocess.run(
            [sys.executable, "-m", "pip", "install", "--upgrade", *packages],
            stdout=log,
            stderr=subprocess.STDOUT,
            text=True,
        )
    if proc.returncode == 0:
        print("[OK] pip install succeeded.")
    else:
        print(f"[WARN] pip install exited with {proc.returncode}; continuing with stdlib agent.")


def ensure_cloudflared():
    on_path = shutil.which("cloudflared")
    if on_path:
        return on_path
    if os.path.isfile(CLOUDFLARED_PATH) and os.path.getsize(CLOUDFLARED_PATH) > 1_000_000:
        return CLOUDFLARED_PATH

    tmp_path = CLOUDFLARED_PATH + ".download"
    try:
        req = urllib.request.Request(CLOUDFLARED_URL, headers={"User-Agent": "vps-bootstrap/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp, open(tmp_path, "wb") as out:
            shutil.copyfileobj(resp, out)
        os.replace(tmp_path, CLOUDFLARED_PATH)
        print(f"[OK] Downloaded {CLOUDFLARED_PATH}")
        return CLOUDFLARED_PATH
    except Exception as exc:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        print(f"[WARN] cloudflared download failed: {exc}")
        return None


def ensure_firewall_rule():
    if not is_admin():
        return
    rule_name = "VPS Host Agent 8787"
    check = subprocess.run(
        ["netsh", "advfirewall", "firewall", "show", "rule", f"name={rule_name}"],
        capture_output=True,
        text=True,
    )
    if check.returncode != 0:
        subprocess.run(
            [
                "netsh", "advfirewall", "firewall", "add", "rule",
                f"name={rule_name}", "dir=in", "action=allow",
                "protocol=TCP", f"localport={PORT}", "profile=any",
            ],
            check=False,
        )


def wait_for_agent(timeout: float = 15.0) -> bool:
    deadline = time.time() + timeout
    url = f"http://{HOST}:{PORT}/health"
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status < 500:
                    return True
        except Exception:
            time.sleep(0.4)
    return False


def write_endpoint_state(url: str):
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump({"agent_url": url, "updated_at": int(time.time())}, f, indent=2)


def main():
    ensure_agent_file()
    ensure_firewall_rule()
    if "--with-fastapi" in sys.argv:
        try_pip_install(["fastapi", "uvicorn[standard]"])
    cloudflared_bin = ensure_cloudflared()

    agent_log = open(AGENT_LOG_PATH, "w", encoding="utf-8")
    agent_proc = subprocess.Popen(
        [sys.executable, AGENT_PATH],
        cwd=BASE_DIR,
        stdout=agent_log,
        stderr=subprocess.STDOUT,
    )

    tunnel_proc = None
    try:
        if not wait_for_agent():
            agent_log.flush()
            with open(AGENT_LOG_PATH, "r", encoding="utf-8", errors="replace") as f:
                print(f.read())
            raise RuntimeError(f"agent.py did not respond on http://{HOST}:{PORT}")

        print(f"[OK] agent.py listening on http://{HOST}:{PORT}")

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
                    print(f"\n[READY] Saved {url} -> {STATE_FILE}\n")
            tunnel_proc.wait()
        else:
            agent_proc.wait()
    finally:
        if tunnel_proc and tunnel_proc.poll() is None:
            tunnel_proc.terminate()
        if agent_proc.poll() is None:
            agent_proc.terminate()
        agent_log.close()


if __name__ == "__main__":
    main()
