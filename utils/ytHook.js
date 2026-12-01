export function ytId(u) {
  const m = String(u || '').match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// Runs inside m.youtube.com. Tries: page player data -> innertube IOS/ANDROID -> network sniff.
export const ytHook = (vid, mode) => String.raw`(function(){
  if (window.__b24y) return; window.__b24y = 1;
  var VID = ${JSON.stringify(vid)}, MODE = ${JSON.stringify(mode)};
  var finished = false;
  function post(o){ if (finished) return; finished = true; window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  function byBitrate(a, b){ return (b.bitrate || 0) - (a.bitrate || 0); }
  function pick(pr){
    if (!pr || !pr.streamingData) return null;
    var sd = pr.streamingData;
    var title = (pr.videoDetails && pr.videoDetails.title) || '';
    var f = null;
    if (MODE === 'video') {
      f = (sd.formats || []).filter(function(x){ return x.url && /video\/mp4/.test(x.mimeType || ''); })
        .sort(function(a, b){ return (b.height || 0) - (a.height || 0); })[0];
    } else {
      var au = (sd.adaptiveFormats || []).filter(function(x){ return x.url && /^audio\//.test(x.mimeType || ''); });
      f = au.filter(function(x){ return x.itag === 140; })[0]
        || au.filter(function(x){ return /audio\/mp4/.test(x.mimeType); }).sort(byBitrate)[0]
        || au.sort(byBitrate)[0];
    }
    if (!f) return null;
    var url = f.url;
    // full-file range removed: yt rejects huge ranges
    var mime = (f.mimeType || '').split(';')[0];
    var ext = MODE === 'video' ? 'mp4' : (/mp4/.test(mime) ? 'm4a' : 'webm');
    return { stream_url: url, title: title, ext: ext, mimetype: mime, source: 'webview' };
  }
  function tryPlayer(pr){ var r = pick(pr); if (r) post({ yt: r }); return !!r; }
  function innertube(client){
    var key = '';
    try { key = window.ytcfg.get('INNERTUBE_API_KEY') || ''; } catch(e){}
    return fetch('/youtubei/v1/player' + (key ? '?key=' + key : ''), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: VID, contentCheckOk: true, racyCheckOk: true, context: { client: client } })
    }).then(function(r){ return r.json(); });
  }
  var CLIENTS = []; // iOS/Android urls die after ~1MB (need PO token)
  var step = 0, started = Date.now(), busy = false;
  setInterval(function(){
    if (finished) return;
    try { var v = document.querySelector('video'); if (v) v.muted = true; } catch(e){}
    if (Date.now() - started > 16000) {
      var pr = window.ytInitialPlayerResponse, sd = pr && pr.streamingData;
      var af = (sd && sd.adaptiveFormats) || [];
      var gv = 0, sb = 0;
      try { performance.getEntriesByType('resource').forEach(function(e){ if (/googlevideo/.test(e.name)) { gv++; if (e.name.indexOf('sabr=1') > -1) sb++; } }); } catch(e){}
      return post({ error: 'yt: no stream found | status=' + (pr && pr.playabilityStatus && pr.playabilityStatus.status) + ' fmts=' + af.length + ' withUrl=' + af.filter(function(x){ return x.url; }).length + ' sabrUrl=' + !!(sd && sd.serverAbrStreamingUrl) + ' gvReq=' + gv + ' gvSabr=' + sb });
    }
    if (busy) return;
    if (step === 0) {
      if (window.ytInitialPlayerResponse) { if (tryPlayer(window.ytInitialPlayerResponse)) return; step = 1; }
      else if (Date.now() - started > 3000) step = 1;
      else return;
    }
    if (step >= 1 && step <= CLIENTS.length) {
      busy = true; var c = CLIENTS[step - 1]; step++;
      innertube(c).then(function(pr){ tryPlayer(pr); }).catch(function(){}).then(function(){ busy = false; });
      return;
    }
    if (MODE !== 'audio') return;
    try {
      var es = performance.getEntriesByType('resource');
      for (var i = 0; i < es.length; i++) {
        var n = es[i].name;
        if (/googlevideo\.com\/videoplayback/.test(n) && /[?&]mime=audio/.test(n) && n.indexOf('sabr=1') < 0) {
          var clean = n.replace(/[?&]range=[^&]*/, '').replace(/[?&]rn=\d+/, '').replace(/[?&]rbuf=\d+/, '');
          var web = /mime=audio%2Fwebm/.test(n);
          return post({ yt: { stream_url: clean, title: document.title.replace(/ - YouTube$/, ''), ext: web ? 'webm' : 'm4a', mimetype: web ? 'audio/webm' : 'audio/mp4', source: 'webview' } });
        }
      }
      var vv = document.querySelector('video'); if (vv) vv.play();
    } catch(e){}
  }, 400);
})(); true;`;
