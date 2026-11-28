import os, re, glob, pathlib

# 1) JDK 25 in CI
for f in glob.glob(".github/workflows/*.y*ml"):
    s = pathlib.Path(f).read_text()
    n = re.sub(r"(java-version:\s*)['\"]?\d+['\"]?", r"\g<1>'25'", s)
    if n != s:
        pathlib.Path(f).write_text(n)
        print("java-version -> 25:", f)

# 2) don't let a missing libthroth.so kill the app
old = 'System.loadLibrary("throth")'
new = ('try { System.loadLibrary("throth") } catch (e: UnsatisfiedLinkError) '
       '{ android.util.Log.e("Throth", "libthroth.so missing", e) }')
found = False
for root, dirs, files in os.walk("."):
    dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "build")]
    if "ThrothModule.kt" in files:
        p = os.path.join(root, "ThrothModule.kt")
        s = open(p).read()
        assert old in s, "loadLibrary line not found in " + p
        if "libthroth.so missing" not in s:
            open(p, "w").write(s.replace(old, new))
        print("guarded:", p)
        found = True
print("ThrothModule found:", found)
