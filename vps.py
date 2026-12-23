import ctypes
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
AGENT_PATH = os.path.join(BASE_DIR, "agent.py")
BOOT_DIR = os.path.join(BASE_DIR, "boot_hooks")
MANIFEST_PATH = os.path.join(BASE_DIR, "vps_boot.json")
CLOUDFLARED_PATH = os.path.join(BASE_DIR, "cloudflared.exe")
STATE_FILE = os.path.join(BASE_DIR, "agent_endpoint.json")

AGENT_LOG = os.path.join(BASE_DIR, "agent.log")
HOOK_LOG = os.path.join(BASE_DIR, "boot_hooks.log")
PIP_LOG = os.path.join(BASE_DIR, "pip_install.log")

CLOUDFLARED_URL = (
    "https://github.com/cloudflare/cloudflared/releases/latest/download/"
    "cloudflared-windows-amd64.exe"
)

DEFAULT_AGENT_CODE = '''import json
import os
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = os.environ.get("VPS_AGENT_HOST", "127.0.0.1")
PORT = int(os.environ.get("VPS_AGENT_PORT", "8787"))

class Handler(BaseHTTPRequestHandler):
    def _send_json(self, code, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path in ("/", "/health", "/status"):
            self._send_json(200, {"status": "ok", "host": HOST, "port": PORT})
        else:
            self._send_json(404, {"error": "not_found", "path": self.path})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        body = self.rfile.read(length).decode("utf-8", errors="replace")
        if self.path == "/exec" and os.environ.get("ALLOW_REMOTE_EXEC") == "1":
            try:
                data = json.loads(body or "{}")
                cmd = data.get("cmd", "")
                proc = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=30)
                self._send_json(200, {
                    "ok": proc.returncode == 0,
                    "code": proc.returncode,
                    "stdout": proc.stdout[-4000:],
                    "stderr": proc.stderr[-4000:],
                })
            except Exception as exc:
                self._send_json(500, {"ok": False, "error": str(exc)})
            return
        self._send_json(200, {"ok": True, "path": self.path})

    def log_message(self, *args):
        return

if __name__ == "__main__":
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
'''

DEFAULT_MANIFEST = {
    "pip_packages": [],
    "hooks": [],
    "enable_cloudflared": True,
    "agent_env": {}
}


def is_admin() -> bool:
    if os.name != "nt":
        return os.geteuid() == 0
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def ensure_dirs_and_files():
    os.makedirs(BOOT_DIR, exist_ok=True)

    if not os.path.isfile(MANIFEST_PATH):
        with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
            json.dump(DEFAULT_MANIFEST, f, indent=2)
        print(f"[FIX] Created {MANIFEST_PATH}")

    if not os.path.isfile(AGENT_PATH) or os.path.getsize(AGENT_PATH) == 0:
        tmp = AGENT_PATH + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(DEFAULT_AGENT_CODE)
        os.replace(tmp, AGENT_PATH)
        print(f"[FIX] Created {AGENT_PATH}")
    else:
        print(f"[OK] {AGENT_PATH} exists")


def load_manifest() -> dict:
    try:
        with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            merged = dict(DEFAULT_MANIFEST)
            merged.update(data)
            return merged
    except Exception as exc:
        print(f"[WARN] Bad manifest {MANIFEST_PATH}: {exc}")
    return dict(DEFAULT_MANIFEST)


def download_file(url: str, dest: str, timeout: int = 90) -> bool:
    os.makedirs(os.path.dirname(os.path.abspath(dest)), exist_ok=True)
    tmp = dest + ".part"

    def cleanup():
        if os.path.exists(tmp):
            try:
                os.remove(tmp)
            except Exception:
                pass

    # 1. curl.exe (uses OS trust store on Windows)
    curl_bin = shutil.which("curl.exe") or shutil.which("curl")
    if curl_bin:
        r = subprocess.run(
            [curl_bin, "-fsSL", "--max-time", str(timeout), "-A", "vps-bootstrap/2.0", url, "-o", tmp],
            capture_output=True, text=True
        )
        if r.returncode == 0 and os.path.isfile(tmp) and os.path.getsize(tmp) > 0:
            os.replace(tmp, dest)
            return True
        cleanup()

    # 2. PowerShell Invoke-WebRequest (Windows fallback)
    if os.name == "nt":
        ps = shutil.which("pwsh") or shutil.which("powershell")
        if ps:
            cmd = (
                f"$ProgressPreference='SilentlyContinue'; "
                f"Invoke-WebRequest -Uri '{url}' -OutFile '{tmp}' -UseBasicParsing"
            )
            r = subprocess.run([ps, "-NoProfile", "-Command", cmd], capture_output=True, text=True)
            if r.returncode == 0 and os.path.isfile(tmp) and os.path.getsize(tmp) > 0:
                os.replace(tmp, dest)
                return True
            cleanup()

    # 3. Python urllib (with certifi if present, then unverified fallback only as last resort)
    try:
        import ssl
        ctx = ssl.create_default_context()
        try:
            import certifi
            ctx.load_verify_locations(certifi.where())
        except Exception:
            pass
        req = urllib.request.Request(url, headers={"User-Agent": "vps-bootstrap/2.0"})
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp, open(tmp, "wb") as out:
            shutil.copyfileobj(resp, out)
        os.replace(tmp, dest)
        return True
    except Exception:
        cleanup()

    try:
        import ssl
        ctx = ssl._create_unverified_context()
        req = urllib.request.Request(url, headers={"User-Agent": "vps-bootstrap/2.0"})
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp, open(tmp, "wb") as out:
            shutil.copyfileobj(resp, out)
        os.replace(tmp, dest)
        print(f"[WARN] Downloaded {dest} with SSL verification bypassed")
        return True
    except Exception as exc:
        cleanup()
        print(f"[WARN] Download failed for {url}: {exc}")
        return False


def ensure_pip_packages(packages: list):
    if not packages:
        return
    print(f"[FIX] Installing pip packages -> {PIP_LOG}")
    with open(PIP_LOG, "w", encoding="utf-8") as log:
        for pkg in packages:
            cmd = [sys.executable, "-m", "pip", "install", "--upgrade", pkg]
            r = subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT, text=True)
            if r.returncode != 0:
                # Retry with trusted hosts if corporate/VPS proxy breaks TLS
                cmd_retry = cmd + ["--trusted-host", "pypi.org", "--trusted-host", "files.pythonhosted.org"]
                r = subprocess.run(cmd_retry, stdout=log, stderr=subprocess.STDOUT, text=True)
            print(f"[{'OK' if r.returncode == 0 else 'WARN'}] pip {pkg} (exit {r.returncode})")


def build_hook_command(entry) -> list | None:
    if isinstance(entry, str):
        path = entry if os.path.isabs(entry) else os.path.join(BASE_DIR, entry)
        spec = {"path": path, "args": [], "background": False}
    elif isinstance(entry, dict):
        raw_path = entry.get("path", "")
        path = raw_path if os.path.isabs(raw_path) else os.path.join(BASE_DIR, raw_path)
        spec = {
            "path": path,
            "args": entry.get("args", []),
            "background": bool(entry.get("background", False)),
            "runner": entry.get("runner"),
        }
    else:
        return None

    path = spec["path"]
    if not os.path.isfile(path):
        print(f"[WARN] Hook missing: {path}")
        return None

    ext = os.path.splitext(path)[1].lower()
    runner = spec.get("runner")
    args = [str(a) for a in spec.get("args", [])]

    if runner:
        return [runner, path, *args]
    if ext == ".ps1":
        ps = shutil.which("pwsh") or shutil.which("powershell") or "powershell"
        return [ps, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path, *args]
    if ext == ".py":
        return [sys.executable, path, *args]
    if ext in (".bat", ".cmd"):
        return ["cmd.exe", "/c", path, *args]
    if ext == ".sh":
        sh = shutil.which("bash") or shutil.which("sh") or "sh"
        return [sh, path, *args]
    if ext in (".js", ".mjs"):
        node = shutil.which("node")
        return [node, path, *args] if node else None
    if ext == ".exe":
        return [path, *args]
    return None


def run_hooks(manifest_hooks: list):
    bg_procs = []
    discovered = []
    for name in sorted(os.listdir(BOOT_DIR)):
        full = os.path.join(BOOT_DIR, name)
        if os.path.isfile(full) and not name.startswith("_"):
            discovered.append(full)

    all_hooks = list(manifest_hooks) + discovered
    if not all_hooks:
        return bg_procs

    with open(HOOK_LOG, "a", encoding="utf-8") as log:
        for item in all_hooks:
            cmd = build_hook_command(item)
            if not cmd:
                continue
            bg = isinstance(item, dict) and bool(item.get("background", False))
            label = cmd[1] if len(cmd) > 1 else cmd[0]
            log.write(f"\n=== HOOK ({'bg' if bg else 'fg'}): {' '.join(cmd)} ===\n")
            log.flush()
            if bg:
                p = subprocess.Popen(cmd, cwd=BASE_DIR, stdout=log, stderr=subprocess.STDOUT)
                bg_procs.append(p)
                print(f"[OK] Started background hook: {label} (PID {p.pid})")
            else:
                r = subprocess.run(cmd, cwd=BASE_DIR, stdout=log, stderr=subprocess.STDOUT, text=True)
                print(f"[{'OK' if r.returncode == 0 else 'WARN'}] Hook {label} exited {r.returncode}")
    return bg_procs


def ensure_firewall_rule():
    if os.name != "nt" or not is_admin():
        return
    rule = "VPS Host Agent 8787"
    chk = subprocess.run(
        ["netsh", "advfirewall", "firewall", "show", "rule", f"name={rule}"],
        capture_output=True, text=True
    )
    if chk.returncode != 0:
        subprocess.run(
            [
                "netsh", "advfirewall", "firewall", "add", "rule",
                f"name={rule}", "dir=in", "action=allow",
                "protocol=TCP", f"localport={PORT}", "profile=any",
            ],
            check=False
        )


def ensure_cloudflared(enabled: bool):
    if not enabled or os.name != "nt":
        return None
    on_path = shutil.which("cloudflared")
    if on_path:
        return on_path
    if os.path.isfile(CLOUDFLARED_PATH) and os.path.getsize(CLOUDFLARED_PATH) > 1_000_000:
        return CLOUDFLARED_PATH
    print("[FIX] Downloading cloudflared.exe...")
    if download_file(CLOUDFLARED_URL, CLOUDFLARED_PATH):
        return CLOUDFLARED_PATH
    return None


def wait_for_agent(timeout: float = 20.0) -> bool:
    deadline = time.time() + timeout
    url = f"http://{HOST}:{PORT}/health"
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status < 500:
                    return True
        except Exception:
            time.sleep(0.35)
    return False


def main():
    ensure_dirs_and_files()
    manifest = load_manifest()

    if "--install-fastapi" in sys.argv:
        pkgs = list(manifest.get("pip_packages", [])) + ["fastapi", "uvicorn[standard]"]
        ensure_pip_packages(pkgs)
    elif manifest.get("pip_packages"):
        ensure_pip_packages(manifest["pip_packages"])

    ensure_firewall_rule()
    bg_hooks = run_hooks(manifest.get("hooks", []))

    env = os.environ.copy()
    env["VPS_AGENT_HOST"] = HOST
    env["VPS_AGENT_PORT"] = str(PORT)
    for k, v in (manifest.get("agent_env") or {}).items():
        env[str(k)] = str(v)

    agent_log_f = open(AGENT_LOG, "w", encoding="utf-8")
    agent_proc = subprocess.Popen(
        [sys.executable, AGENT_PATH],
        cwd=BASE_DIR,
        env=env,
        stdout=agent_log_f,
        stderr=subprocess.STDOUT,
    )

    cf_bin = ensure_cloudflared(bool(manifest.get("enable_cloudflared", True)))
    tunnel_proc = None

    try:
        if not wait_for_agent():
            agent_log_f.flush()
            with open(AGENT_LOG, "r", encoding="utf-8", errors="replace") as f:
                print(f.read())
            raise RuntimeError(f"agent.py did not respond on http://{HOST}:{PORT}")

        print(f"[OK] agent.py listening on http://{HOST}:{PORT}")

        if cf_bin:
            tunnel_proc = subprocess.Popen(
                [cf_bin, "tunnel", "--url", f"http://{HOST}:{PORT}"],
                cwd=BASE_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )
            for line in tunnel_proc.stdout:
                print(line, end="")
                m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
                if m:
                    url = m.group(0)
                    with open(STATE_FILE, "w", encoding="utf-8") as sf:
                        json.dump({"agent_url": url, "updated_at": int(time.time())}, sf, indent=2)
                    print(f"\n[READY] Saved {url} -> {STATE_FILE}\n")
            tunnel_proc.wait()
        else:
            print("[INFO] Running without cloudflared tunnel.")
            agent_proc.wait()
    finally:
        for p in [tunnel_proc, agent_proc, *bg_hooks]:
            if p is not None and p.poll() is None:
                try:
                    p.terminate()
                except Exception:
                    pass
        agent_log_f.close()


if __name__ == "__main__":
    main()
