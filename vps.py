import json
import os
import re
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

AGENT_PATH = Path(r"C:\agent.py")
LOG_PATH = Path(r"C:\agent.log")
ENDPOINT_PATH = Path(r"C:\agent_endpoint.json")
RCC_ROOT = Path(r"C:\rcc")
JOBS_ROOT = Path(r"C:\rcc_jobs")
CLOUDFLARED_PATH = Path(r"C:\cloudflared.exe")

AGENT_HOST = "127.0.0.1"
AGENT_PORT = 8787
SHARED_KEY = "CHANGE_ME_SHARED_SECRET"

AGENT_CODE = r'''import hashlib
import http.server
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path

HOST = "127.0.0.1"
PORT = int(os.environ.get("AGENT_PORT", "8787"))
SHARED_KEY = os.environ.get("AGENT_SHARED_KEY", "CHANGE_ME_SHARED_SECRET")
RCC_ROOT = Path(os.environ.get("RCC_ROOT", r"C:\rcc"))
JOBS_ROOT = Path(os.environ.get("RCC_JOBS_ROOT", r"C:\rcc_jobs"))
LOG_PATH = Path(os.environ.get("AGENT_LOG", r"C:\agent.log"))

JOBS_ROOT.mkdir(parents=True, exist_ok=True)
LOG_PATH.parent.mkdir(parents=True, exist_ok=True)

LOCK = threading.Lock()
JOBS = {}


def log(msg: str) -> None:
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line, flush=True)
    try:
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(line + "\n")
            f.flush()
    except Exception:
        pass


def port_in_use(port: int) -> bool:
    for family, addr in ((socket.AF_INET, ("127.0.0.1", port)), (socket.AF_INET6, ("::1", port))):
        try:
            with socket.socket(family, socket.SOCK_STREAM) as s:
                s.settimeout(0.4)
                if s.connect_ex(addr) == 0:
                    return True
        except Exception:
            pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.bind(("0.0.0.0", port))
        return False
    except OSError:
        return True


def pick_port(preferred: int, min_port: int, max_port: int) -> int:
    if min_port <= preferred <= max_port and not port_in_use(preferred):
        return preferred
    for p in range(min_port, max_port + 1):
        if not port_in_use(p):
            return p
    return preferred


def find_custom_rcc(year: int, job_dir: Path) -> Path | None:
    candidates = [
        RCC_ROOT / str(year) / "RCCService.exe",
        RCC_ROOT / f"rcc{year}" / "RCCService.exe",
        RCC_ROOT / str(year) / "RobloxServer.exe",
        RCC_ROOT / "RCCService.exe",
        job_dir / "version_pack" / "RCCService.exe",
    ]
    for c in candidates:
        if c.exists():
            return c
    if RCC_ROOT.exists():
        for root, _, files in os.walk(RCC_ROOT):
            for name in files:
                low = name.lower()
                if "rcc" in low and low.endswith(".exe"):
                    p = Path(root) / name
                    if str(year) in str(p) or not (RCC_ROOT / str(year)).exists():
                        return p
    return None


def parse_multipart(headers, body: bytes):
    ctype = headers.get("Content-Type", "")
    m = re.search(r"boundary=([^\s;]+)", ctype)
    if not m:
        return {}, {}
    boundary = m.group(1).strip('"').encode("utf-8")
    parts = body.split(b"--" + boundary)
    fields = {}
    files = {}

    for part in parts[1:]:
        if part.startswith(b"--"):
            break
        part = part.lstrip(b"\r\n")
        if part.endswith(b"\r\n"):
            part = part[:-2]
        sep = part.find(b"\r\n\r\n")
        if sep == -1:
            continue
        raw_hdr = part[:sep].decode("utf-8", errors="replace")
        content = part[sep + 4:]
        if content.endswith(b"\r\n"):
            content = content[:-2]

        disp = re.search(r'Content-Disposition:[^\r\n]*', raw_hdr, re.I)
        if not disp:
            continue
        disp_line = disp.group(0)
        nm = re.search(r'name="([^"]+)"', disp_line)
        if not nm:
            continue
        name = nm.group(1)
        fn = re.search(r'filename="([^"]*)"', disp_line)
        if fn and fn.group(1):
            files[name] = (Path(fn.group(1)).name, content)
        else:
            fields[name] = content.decode("utf-8", errors="replace")
    return fields, files


def self_test_process(proc: subprocess.Popen, port: int, job_log: Path, wait_sec: float = 3.0):
    deadline = time.time() + wait_sec
    while time.time() < deadline:
        code = proc.poll()
        if code is not None:
            tail = ""
            try:
                tail = job_log.read_text(encoding="utf-8", errors="replace")[-1500:]
            except Exception:
                pass
            return False, f"RCC exited early (code={code}). Log tail: {tail}"
        time.sleep(0.35)

    listening = port_in_use(port)
    if proc.poll() is not None:
        return False, f"RCC exited right after startup (code={proc.returncode})"
    return True, f"alive=True port_bound_check={listening}"


class AgentHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _send_json(self, code: int, payload: dict) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(raw)

    def _authorized(self) -> bool:
        key = self.headers.get("x-host-key", "")
        return key == SHARED_KEY

    def do_GET(self) -> None:
        if self.path.startswith("/health"):
            with LOCK:
                active = sum(1 for j in JOBS.values() if j["proc"].poll() is None)
            self._send_json(200, {"ok": True, "active_jobs": active, "rcc_root": str(RCC_ROOT)})
            return
        self._send_json(404, {"ok": False, "error": "not found"})

    def do_POST(self) -> None:
        if not self._authorized():
            self._send_json(401, {"ok": False, "error": "unauthorized"})
            return

        length = int(self.headers.get("Content-Length", "0") or "0")
        body = self.rfile.read(length) if length > 0 else b""

        if self.path.startswith("/stop"):
            try:
                data = json.loads(body.decode("utf-8") or "{}")
            except Exception:
                data = {}
            job_id = str(data.get("job_id", "")).strip()
            with LOCK:
                job = JOBS.pop(job_id, None)
            if job and job["proc"].poll() is None:
                try:
                    job["proc"].terminate()
                    job["proc"].wait(timeout=3)
                except Exception:
                    try:
                        job["proc"].kill()
                    except Exception:
                        pass
                log(f"Stopped job {job_id}")
            self._send_json(200, {"ok": True, "stopped": job_id})
            return

        if not self.path.startswith("/host"):
            self._send_json(404, {"ok": False, "error": "not found"})
            return

        fields, files = parse_multipart(self.headers, body)
        name = fields.get("name", "Server")
        year = int(fields.get("year", "2016") or "2016")
        preferred_port = int(fields.get("preferred_port", "53640") or "53640")
        min_port = int(fields.get("min_port", "53640") or "53640")
        max_port = int(fields.get("max_port", "53649") or "53649")
        host_user = fields.get("host", "Player")

        job_id = uuid.uuid4().hex[:10]
        job_dir = JOBS_ROOT / job_id
        job_dir.mkdir(parents=True, exist_ok=True)

        map_path = None
        if "map" in files:
            fname, data = files["map"]
            map_path = job_dir / (fname or "place.rbxl")
            map_path.write_bytes(data)

        if "version_pack" in files:
            zname, zdata = files["version_pack"]
            zip_path = job_dir / (zname or "pack.zip")
            zip_path.write_bytes(zdata)
            try:
                import zipfile
                extract_dir = job_dir / "version_pack"
                extract_dir.mkdir(exist_ok=True)
                with zipfile.ZipFile(zip_path, "r") as zf:
                    zf.extractall(extract_dir)
            except Exception as e:
                log(f"Job {job_id}: version_pack extract warning: {e}")

        rcc_exe = find_custom_rcc(year, job_dir)
        if rcc_exe is None:
            msg = f"No custom RCC binary found for year {year} under {RCC_ROOT}"
            log(f"ERROR job {job_id}: {msg}")
            self._send_json(400, {"ok": False, "error": msg, "job_id": job_id})
            return

        port = pick_port(preferred_port, min_port, max_port)
        job_log = job_dir / "rcc.log"

        cmd = [str(rcc_exe), "-console", "-verbose", "-placeid", "0", "-port", str(port)]
        if map_path and map_path.exists():
            cmd.extend(["-file", str(map_path)])

        log(f"Starting job {job_id} ({name}, year={year}, host={host_user}, port={port}): {' '.join(cmd)}")
        log_fp = open(job_log, "ab", buffering=0)
        try:
            proc = subprocess.Popen(
                cmd,
                cwd=str(rcc_exe.parent),
                stdout=log_fp,
                stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0,
            )
        except Exception as e:
            log_fp.close()
            log(f"ERROR spawning RCC for job {job_id}: {e}")
            self._send_json(500, {"ok": False, "error": str(e), "job_id": job_id})
            return

        ok, diag = self_test_process(proc, port, job_log, wait_sec=3.0)
        log(f"Job {job_id} self-test: ok={ok} ({diag})")
        if not ok:
            log_fp.close()
            self._send_json(500, {"ok": False, "error": diag, "job_id": job_id, "port": port})
            return

        with LOCK:
            JOBS[job_id] = {"proc": proc, "port": port, "log_fp": log_fp, "log_path": str(job_log)}

        self._send_json(200, {
            "ok": True,
            "job_id": job_id,
            "port": port,
            "rcc_exe": str(rcc_exe),
            "self_test": diag,
        })

    def log_message(self, fmt: str, *args) -> None:
        log("HTTP " + (fmt % args))


def main() -> None:
    RCC_ROOT.mkdir(parents=True, exist_ok=True)
    log(f"Agent listening on http://{HOST}:{PORT} (RCC_ROOT={RCC_ROOT})")
    server = http.server.ThreadingHTTPServer((HOST, PORT), AgentHandler)
    server.serve_forever()


if __name__ == "__main__":
    main()
'''


def ensure_agent_py() -> None:
    current = AGENT_PATH.read_text(encoding="utf-8") if AGENT_PATH.exists() else ""
    if current != AGENT_CODE:
        AGENT_PATH.write_text(AGENT_CODE, encoding="utf-8")
        print(f"Wrote/updated {AGENT_PATH}", flush=True)


def ensure_cloudflared() -> Path | None:
    if CLOUDFLARED_PATH.exists():
        return CLOUDFLARED_PATH
    for cand in (r"C:\Program Files (x86)\cloudflared\cloudflared.exe", r"C:\Program Files\cloudflared\cloudflared.exe"):
        if Path(cand).exists():
            return Path(cand)
    urls = [
        "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe",
    ]
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as r, open(CLOUDFLARED_PATH, "wb") as f:
                f.write(r.read())
            print(f"Downloaded cloudflared to {CLOUDFLARED_PATH}", flush=True)
            return CLOUDFLARED_PATH
        except Exception as e:
            print(f"cloudflared download failed ({e})", flush=True)
    return None


def wait_agent_health(timeout_sec: float = 10.0) -> bool:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with socket.create_connection((AGENT_HOST, AGENT_PORT), timeout=1.0):
                return True
        except Exception:
            time.sleep(0.3)
    return False


def main() -> None:
    ensure_agent_py()
    RCC_ROOT.mkdir(parents=True, exist_ok=True)
    (RCC_ROOT / "2016").mkdir(parents=True, exist_ok=True)
    (RCC_ROOT / "2015").mkdir(parents=True, exist_ok=True)

    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    env["AGENT_PORT"] = str(AGENT_PORT)
    env["AGENT_SHARED_KEY"] = SHARED_KEY
    env["RCC_ROOT"] = str(RCC_ROOT)
    env["AGENT_LOG"] = str(LOG_PATH)

    agent_proc = subprocess.Popen(
        [sys.executable, "-u", str(AGENT_PATH)],
        env=env,
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0,
    )
    if not wait_agent_health():
        print("Agent failed to bind port 8787. Check C:\\agent.log", flush=True)
        sys.exit(1)

    cf = ensure_cloudflared()
    cf_proc = None
    tunnel_url = ""
    if cf:
        cf_proc = subprocess.Popen(
            [str(cf), "tunnel", "--url", f"http://{AGENT_HOST}:{AGENT_PORT}"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        start = time.time()
        while time.time() - start < 25:
            line = cf_proc.stdout.readline() if cf_proc.stdout else ""
            if not line:
                time.sleep(0.2)
                continue
            m = re.search(r"https://[a-z0-9\-]+\.trycloudflare\.com", line)
            if m:
                tunnel_url = m.group(0)
                break

    endpoint_data = {
        "local_url": f"http://{AGENT_HOST}:{AGENT_PORT}",
        "tunnel_url": tunnel_url,
        "rcc_root": str(RCC_ROOT),
        "updated_at": int(time.time()),
    }
    ENDPOINT_PATH.write_text(json.dumps(endpoint_data, indent=2), encoding="utf-8")
    print(f"Endpoint written to {ENDPOINT_PATH}: {tunnel_url or endpoint_data['local_url']}", flush=True)
    print(f"Drop your custom RCC binaries in {RCC_ROOT}\\2016\\RCCService.exe and {RCC_ROOT}\\2015\\RCCService.exe", flush=True)

    try:
        while True:
            if agent_proc.poll() is not None:
                print("Agent exited; restarting...", flush=True)
                agent_proc = subprocess.Popen([sys.executable, "-u", str(AGENT_PATH)], env=env)
                wait_agent_health()
            time.sleep(3)
    except KeyboardInterrupt:
        for p in (cf_proc, agent_proc):
            if p and p.poll() is None:
                try:
                    p.terminate()
                except Exception:
                    pass


if __name__ == "__main__":
    main()
