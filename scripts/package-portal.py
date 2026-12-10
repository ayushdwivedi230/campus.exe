"""Package the built browser game for a private HTML5 portal upload."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
build = root / "dist"
index = (build / "index.html").read_text(encoding="utf-8")
if 'src="/assets/' in index:
    raise SystemExit("Rebuild with a relative Vite base before packaging.")
output = root / "campus-html5.zip"
with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
    for path in sorted(build.rglob("*")):
        if path.is_file():
            archive.write(path, path.relative_to(build).as_posix())
with ZipFile(output) as archive:
    if archive.testzip() or "index.html" not in archive.namelist():
        raise SystemExit("Portal package verification failed.")
    print(f"{output.name}: {len(archive.namelist())} files, {output.stat().st_size} bytes")
