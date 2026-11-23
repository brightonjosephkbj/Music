import re, shutil
p = "screens/SearchScreen.js"
src = open(p, encoding="utf-8").read()

m = re.search(r'import\s*\{([^}]*)\}\s*from\s*["\']react-native["\'];?', src)
assert m, "react-native import block not found"
names = [n.strip() for n in m.group(1).split(",") if n.strip()]
print("react-native imports:", names)

seen, deduped = set(), []
for n in names:
    if n in seen:
        print("removing duplicate:", n)
        continue
    seen.add(n)
    deduped.append(n)

assert len(deduped) < len(names), "no duplicate inside the react-native block; check the grep output"

new_block = 'import {\n  ' + ",\n  ".join(deduped) + ',\n} from "react-native";'
new_src = src[:m.start()] + new_block + src[m.end():]

shutil.copy(p, p + ".bak_alert")
open(p, "w", encoding="utf-8").write(new_src)
print("fixed; backup at", p + ".bak_alert")
