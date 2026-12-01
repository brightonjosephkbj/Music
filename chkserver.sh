for d in ~/Extractor2 ~/Extractor; do
  echo "=============== $d ==============="
  echo "--- requirements ---"; grep -in "yt-dlp\|yt_dlp\|ejs" $d/requirements.txt
  echo "--- Dockerfile ---"; grep -in "deno\|node\|yt-dlp\|pip" $d/Dockerfile
  echo "--- app.py yt-dlp options ---"; grep -n "js_runtimes\|remote_components\|YoutubeDL(\|extractor_args\|cookiefile\|'format'" $d/app.py | head -n 20
done
