p = ".github/workflows/build.yml"
s = open(p).read()
anchor = "      - name: Upload debug test APK\n"
assert anchor in s, "anchor not found"
step = '''      - name: Verify native libs in the APK
        run: |
          APK=android/app/build/outputs/apk/debug/app-debug.apk
          unzip -l "$APK" | grep -E "libthroth|classes[0-9]*\\.dex" || true
          unzip -l "$APK" | grep -q "lib/arm64-v8a/libthroth.so" || { echo "libthroth.so MISSING from APK"; exit 1; }

'''
if "Verify native libs in the APK" not in s:
    s = s.replace(anchor, step + anchor, 1)
    open(p, "w").write(s)
    print("step added")
