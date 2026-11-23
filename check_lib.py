import re, os, glob

files = glob.glob("screens/library/*.js") + ["screens/library/LibraryScreen.js"]
files = sorted(set(files))
bad = 0
for f in files:
    src = open(f, encoding="utf-8").read()
    for m in re.finditer(r'''(?:from|require\()\s*["'](\.{1,2}/[^"']+)["']''', src):
        rel = m.group(1)
        base = os.path.normpath(os.path.join(os.path.dirname(f), rel))
        ok = any(os.path.exists(base + ext) for ext in ["", ".js", ".jsx", ".json", "/index.js"])
        if not ok:
            bad += 1
            print("MISSING:", f, "->", rel)
print("checked", len(files), "files,", bad, "missing imports")
