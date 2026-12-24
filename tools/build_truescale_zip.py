"""Build dist/truescale.zip (same contents as truescale/build-package.ps1).

Run from the repo root:  python3 tools/build_truescale_zip.py
Batch files are converted to CRLF so Windows cmd.exe runs them reliably.
Tokens and job folders are never included.
"""
import pathlib, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
src = root / "truescale"
out = root / "dist" / "truescale.zip"
files = [
    "index.html", "human-ref.css", "human-ref.js", "standalone.js", "mdim-core.js",
    "Setup TrueScale.bat", "Start TrueScale (Mac).command",
    "images/Size Chart_MTS.svg", "images/REF.png",
    "bridge/answerly.js", "bridge/answerly-server.js", "bridge/config.js",
    "bridge/free-port.ps1", "bridge/start-answerly.bat",
]
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in files:
        data = (src / rel).read_bytes()
        if rel.endswith(".bat"):
            data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        info = zipfile.ZipInfo(rel, date_time=(2026, 1, 1, 0, 0, 0))  # forward slashes: opens cleanly everywhere
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = ((0o100755 if rel.endswith(".command") else 0o100644) << 16)  # Mac starter keeps +x
        z.writestr(info, data)
print(out, out.stat().st_size, "bytes")
