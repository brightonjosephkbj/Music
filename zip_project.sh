OUT=~/storage/downloads/obsidian_src_$(date +%Y%m%d_%H%M).zip
cd ~/B24music_new
zip -r "$OUT" . \
  -x "modules/*" \
  -x "node_modules/*" \
  -x "dist_ota/*" "dist_ota_expo/*" \
  -x "_backups/*" ".fixbak/*" \
  -x ".git/*" \
  -x "native/*/target/*" \
  -x "android/*" "ios/*" \
  -x ".env" ".env.*" \
  -x "*.apk" "*.aab" "*.keystore" "*.jks"
echo "---"
ls -lh "$OUT"
