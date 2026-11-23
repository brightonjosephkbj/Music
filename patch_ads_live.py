path = "src/ads.js"
s = open(path).read()

old = "export const START_IO_TEST_MODE = true;"
new = "export const START_IO_TEST_MODE = false;"

assert s.count(old) == 1, "test mode line not found exactly once"
open(path, "w").write(s.replace(old, new))
print("patched OK")
