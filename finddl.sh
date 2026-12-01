cd ~/B24music_release
grep -rnE "stream_url|finalizeDownload|downloadAsync|createDownloadResumable" --include=*.js . | grep -v node_modules | grep -v bak_ | head -n 40
