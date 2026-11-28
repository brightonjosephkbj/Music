import os, zipfile
SKIP_DIRS = {"node_modules", ".git", "build", ".gradle", "target", ".expo", "dist", ".cxx", "Pods"}
SKIP_EXT = (".so", ".apk", ".aab", ".jks", ".keystore", ".p12", ".pem", ".mp3", ".zip")
out = os.path.expanduser("~/storage/downloads/b24_src.zip")
if not os.path.isdir(os.path.dirname(out)):
    out = os.path.expanduser("~/b24_src.zip")
n = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk("."):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            if f.startswith(".env") or f.lower().endswith(SKIP_EXT):
                continue
            p = os.path.join(root, f)
            if os.path.getsize(p) > 2_000_000:
                continue
            z.write(p); n += 1
print(n, "files ->", out, round(os.path.getsize(out)/1e6, 1), "MB")
