cd ~/B24music_release
echo "=== imports in SearchScreen.js ==="
grep -nE "^import|from '" screens/SearchScreen.js | grep -iE "throth|downloads|saveDownloadToSharedStorage|addDownloadEntry|buildLibraryFilename|throthClean|useDownloads"
echo
echo "=== Throth wrappers ==="
grep -rnE "export (async )?function (musicSearchThroth|musicDownloadThroth|musicStreamThroth)|musicDownloadThroth *=" --include=*.js . | grep -v node_modules | grep -v dist_ | grep -v bak_
echo
echo "=== PasteUrlScreen: spotify handling ==="
grep -nE "[Ss]potify|fetchSpotifyPlaylist|isSpotifyPlaylistUrl" screens/PasteUrlScreen.js | head -n 40
echo
echo "=== spotify response shape (urlFetchClient) ==="
grep -n -A12 "fetchSpotifyPlaylist" services/urlFetchClient.js | head -n 30
