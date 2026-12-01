cd ~/B24music_release
echo "=== files that define Throth functions ==="
grep -rlE "searchThroth|musicStreamThroth|extractMovieThroth" --include=*.js . | grep -v node_modules | grep -v bak_ | grep -v dist_
echo
echo "=== exports in the Throth service ==="
f=$(grep -rlE "export (async )?function searchThroth|export const searchThroth" --include=*.js . | grep -v node_modules | grep -v dist_ | head -n 1)
echo "file: $f"
grep -nE "^export|NativeModules|requireNativeModule|Throth\." "$f" | head -n 60
echo
echo "=== native module functions ==="
grep -rnE "Function\(\"|AsyncFunction\(\"|fun .*Throth|external fun" modules native 2>/dev/null | grep -iE "throth|extract|yt|youtube|stream" | head -n 40
