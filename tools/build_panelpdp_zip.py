"""Build dist/panelpdp.zip (PanelPDP page + its local Answerly helper).

Run from the repo root:  python3 tools/build_panelpdp_zip.py
Batch files are converted to CRLF so Windows cmd.exe runs them reliably;
the Mac .command starter keeps LF and its executable bit.
Tokens and job folders are never included.
"""
import pathlib, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
src = root / "panelpdp"
out = root / "dist" / "panelpdp.zip"
files = [
    "index.html", "quick.html", "panelpdp.css", "panelpdp.js", "render.js", "ai.js",
    "Setup PanelPDP.bat", "Start PanelPDP (Mac).command",
    "bridge/answerly.js", "bridge/answerly-server.js", "bridge/config.js",
    "bridge/free-port.ps1", "bridge/start-answerly.bat",
] + sorted(str(p.relative_to(src)).replace("\\", "/") for p in (src / "templates").iterdir() if p.is_file())
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in files:
        data = (src / rel).read_bytes()
        if rel.endswith(".bat"):
            data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        info = zipfile.ZipInfo(rel, date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        # Mac starter must keep its "run me" permission after unzip
        info.external_attr = ((0o100755 if rel.endswith(".command") else 0o100644) << 16)
        z.writestr(info, data)
print(out, out.stat().st_size, "bytes")
