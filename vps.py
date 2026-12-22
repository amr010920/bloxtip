import os
import socket
import subprocess
import sys
import uuid
import zipfile
from pathlib import Path

ROOT = Path(r"C:\GameHost")
JOBS_DIR = ROOT / "jobs"
VERSIONS_ROOT = ROOT / "versions" / "ver=ralpha"
SHARED_KEY = "CHANGE_ME_SHARED_SECRET"

def bootstrap():
    ROOT.mkdir(parents=True, exist_ok=True)
    JOBS_DIR.mkdir(parents=True, exist_ok=True)

    for mod, pkg in [("fastapi", "fastapi"), ("uvicorn", "uvicorn"), ("multipart", "python-multipart")]:
        try:
            __import__(mod)
        except ImportError:
            subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", pkg])

    subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-Command",
            "if (-not (Get-NetFirewallRule -DisplayName 'VPS Host Agent 8787' -ErrorAction SilentlyContinue)) { "
            "New-NetFirewallRule -DisplayName 'VPS Host Agent 8787' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8787 -Profile Any | Out-Null }",
        ],
        check=False,
    )

bootstrap()

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel

app = FastAPI()
procs: dict[str, subprocess.Popen] = {}

def check_key(x_host_key: str | None):
    if x_host_key != SHARED_KEY:
        raise HTTPException(status_code=401, detail="Unauthorized")

def find_free_udp_port(min_port: int, max_port: int, preferred: int) -> int:
    order = [preferred] + [p for p in range(min_port, max_port + 1) if p != preferred]
    for port in order:
        if port < min_port or port > max_port:
            continue
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            try:
                s.bind(("0.0.0.0", port))
                return port
            except OSError:
                continue
    raise HTTPException(status_code=503, detail="No free UDP port in range")

def find_exe(year_dir: Path) -> Path | None:
    names = ["RobloxPlayerBeta.exe", "RobloxApp.exe", "RobloxStudioBeta.exe", "RobloxApp_studio.exe"]
    for name in names:
        matches = list(year_dir.rglob(name))
        if matches:
            return matches[0]
    return None

@app.post("/host")
async def host_server(
    name: str = Form(...),
    year: int = Form(2016),
    preferred_port: int = Form(53640),
    min_port: int = Form(53640),
    max_port: int = Form(53649),
    host: str = Form("Player"),
    map: UploadFile = File(...),
    version_pack: UploadFile | None = File(None),
    x_host_key: str | None = Header(None),
):
    check_key(x_host_key)
    job_id = uuid.uuid4().hex[:12]
    job_dir = JOBS_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    map_path = job_dir / Path(map.filename or "place.rbxl").name
    map_path.write_bytes(await map.read())

    year_dir = VERSIONS_ROOT / str(year)
    exe = find_exe(year_dir) if year_dir.exists() else None

    if exe is None:
        if version_pack is None:
            raise HTTPException(status_code=400, detail="Client missing on VPS and no version_pack zip uploaded")
        zip_path = job_dir / "version_pack.zip"
        zip_path.write_bytes(await version_pack.read())
        year_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(year_dir)
        exe = find_exe(year_dir)
        if exe is None:
            raise HTTPException(status_code=400, detail="Uploaded zip did not contain a valid server/client exe")

    port = find_free_udp_port(min_port, max_port, preferred_port)
    lua = (
        f"local ns = game:GetService('NetworkServer'); "
        f"game:Load('{map_path.as_uri()}'); "
        f"game:GetService('Players').PlayerAdded:Connect(function(p) p:LoadCharacter() end); "
        f"ns:Start({port}, 10); "
        f"game:GetService('RunService'):Run()"
    )
    args = [str(exe), "-script", lua] if exe.name.lower() == "robloxplayerbeta.exe" else [str(exe), str(map_path), "-script", lua]
    procs[job_id] = subprocess.Popen(args, cwd=str(exe.parent))
    return {"job_id": job_id, "port": port}

class StopReq(BaseModel):
    job_id: str

@app.post("/stop")
def stop_server(req: StopReq, x_host_key: str | None = Header(None)):
    check_key(x_host_key)
    proc = procs.pop(req.job_id, None)
    if proc and proc.poll() is None:
        proc.terminate()
    return {"ok": True}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8787)
