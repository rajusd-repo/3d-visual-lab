"""Build dist/panelpdp.zip (PanelPDP page + its local Answerly helper).

Run from the repo root:  python3 tools/build_panelpdp_zip.py
Batch files are converted to CRLF so Windows cmd.exe runs them reliably.
Tokens and job folders are never included.
"""
import pathlib, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
src = root / "panelpdp"
out = root / "dist" / "panelpdp.zip"
files = [
    "index.html", "quick.html", "panelpdp.css", "panelpdp.js", "render.js", "ai.js",
    "Setup PanelPDP.bat",
    "bridge/answerly.js", "bridge/answerly-server.js", "bridge/config.js",
    "bridge/free-port.ps1", "bridge/start-answerly.bat",
] + sorted(str(p.relative_to(src)).replace("\\", "/") for p in (src / "templates").iterdir() if p.is_file())
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in files:
        data = (src / rel).read_bytes()
        if rel.endswith(".bat"):
            data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        z.writestr(rel, data)
print(out, out.stat().st_size, "bytes")
