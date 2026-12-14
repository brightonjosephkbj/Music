import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { PLAYER_FINDER_JS } from './playerFinder';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// Runs in the page AND every iframe. Hooks fetch/XHR and reports any HLS/DASH manifest by content.
const HOOK_JS = `
(function () {
  if (window.__b24hook) return; window.__b24hook = true;
  var CT = /mpegurl|dash\\+xml/i, SKIP = /image|video|font|javascript|css|html|wasm|json/i;
  function send(o) {
    o.__b24 = 1; o.frame = location.href;
    var s = JSON.stringify(o);
    try { if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(s); return; } } catch (e) {}
    try { window.top.postMessage(s, '*'); } catch (e) {}
  }
  function test(url, ct, getText) {
    if (CT.test(ct)) { send({ type: 'manifest', url: url, ct: ct }); return; }
    if (SKIP.test(ct)) return;
    getText(function (t) {
      if (t && (/^\\s*#EXTM3U/.test(t) || /^\\s*<MPD/.test(t))) send({ type: 'manifest', url: url, ct: ct });
    });
  }
  send({ type: 'hello' });
  setTimeout(function () {
    send({ type: 'status', href: location.href, ref: document.referrer, top: window.top === window,
      title: document.title, body: ((document.body && document.body.innerText) || '').replace(/\\s+/g, ' ').slice(0, 60) });
  }, 8000);
  var of = window.fetch;
  if (of) window.fetch = function () {
    var a = arguments;
    return of.apply(this, a).then(function (r) {
      try {
        var len = +r.headers.get('content-length') || 0;
        if (len < 2e6) test(r.url || String(a[0]), r.headers.get('content-type') || '', function (cb) { r.clone().text().then(cb, function () {}); });
      } catch (e) {}
      return r;
    });
  };
  var oo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function () {
    this.addEventListener('load', function () {
      try {
        if (this.status !== 200) return;
        var self = this;
        test(this.responseURL, this.getResponseHeader('content-type') || '', function (cb) {
          cb(self.responseType === '' || self.responseType === 'text' ? self.responseText : '');
        });
      } catch (e) {}
    });
    return oo.apply(this, arguments);
  };
  // top frame relays messages sent up from cross-origin iframes
  if (window.top === window) {
    window.addEventListener('message', function (e) {
      if (typeof e.data === 'string' && e.data.indexOf('"__b24":1') > -1 && window.ReactNativeWebView) window.ReactNativeWebView.postMessage(e.data);
    });
  }
  // nudge autoplay a few times in every frame
  var n = 0, iv = setInterval(function () {
    if (++n > 6) return clearInterval(iv);
    try {
      document.querySelectorAll('video').forEach(function (v) { v.muted = true; v.play && v.play().catch(function () {}); });
      document.querySelectorAll('[class*=play],[id*=play],button').forEach(function (e) { try { e.click(); } catch (_) {} });
    } catch (e) {}
  }, 4000);
})();
true;
`;

const hidden = { position: 'absolute', top: 0, left: 0, width: 2, height: 2, opacity: 0.01 };

// Stage 1: find the player iframe URL by walking same-origin iframes from the top page.
const FIND_PLAYER_JS = `
(function () {
  if (window.__b24find) return; window.__b24find = true;
  var n = 0;
  function walk(doc, out, depth) {
    if (depth > 4) return;
    var fr = doc.querySelectorAll('iframe');
    for (var i = 0; i < fr.length; i++) {
      var src = fr[i].src || fr[i].getAttribute('data-src') || '';
      if (src) out.push(src);
      try { if (fr[i].contentDocument) walk(fr[i].contentDocument, out, depth + 1); } catch (e) {}
    }
  }
  var iv = setInterval(function () {
    var out = []; walk(document, out, 0);
    var hit = out.filter(function (u) { return /framecenter|kora/i.test(u); })[0];
    if (hit) { clearInterval(iv); window.ReactNativeWebView.postMessage(JSON.stringify({ __b24: 1, type: 'player', url: hit })); return; }
    if (++n % 4 === 0) window.ReactNativeWebView.postMessage(JSON.stringify({ __b24: 1, type: 'seen', urls: out.slice(0, 6) }));
    if (n > 80) clearInterval(iv);
  }, 500);
})();
true;
`;

const webProps = {
  userAgent: UA,
  javaScriptEnabled: true,
  domStorageEnabled: true,
  mediaPlaybackRequiresUserAction: false,
  allowsInlineMediaPlayback: true,
  setSupportMultipleWindows: false,
  javaScriptCanOpenWindowsAutomatically: false,
};

// Plain XHR so the app-wide fetch wrapper (services/gatewayFallback.js) is bypassed.
function xhrGet(url, headers) {
  return new Promise(function (resolve, reject) {
    var x = new XMLHttpRequest();
    x.open('GET', url);
    Object.keys(headers || {}).forEach(function (k) { try { x.setRequestHeader(k, headers[k]); } catch (_) {} });
    x.timeout = 20000;
    x.onload = function () { resolve({ status: x.status, text: x.responseText || '' }); };
    x.onerror = function () { reject(new Error('xhr network error (status ' + x.status + ')')); };
    x.ontimeout = function () { reject(new Error('xhr timeout')); };
    x.send();
  });
}

function b64decode(str) {
  var b = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  if (typeof atob === 'function') return atob(b);
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var out = '', acc = 0, bits = 0;
  for (var i = 0; i < b.length; i++) {
    if (b[i] === '=') break;
    acc = (acc << 6) | chars.indexOf(b[i]); bits += 6;
    if (bits >= 8) { bits -= 8; out += String.fromCharCode((acc >> bits) & 255); acc &= (1 << bits) - 1; }
  }
  return out;
}

// Resolves a match page URL to a live HLS manifest.
// Stage 1 (hidden WebView): find the player iframe URL. Stage 2 (plain fetch): read its token and decode it.
// onResolved({ url, referer, expires, frame })
export function StreamResolver({ matchUrl, onResolved, onFailed, onDebug, timeoutMs = 45000 }) {
  const done = useRef(false);
  const [playerUrl, setPlayerUrl] = useState(null);
  const dbg = (m) => { onDebug && onDebug(m); };

  useEffect(() => {
    done.current = false;
    setPlayerUrl(null);
    const t = setTimeout(() => { if (!done.current) { done.current = true; onFailed && onFailed('timeout'); } }, timeoutMs);
    return () => clearTimeout(t);
  }, [matchUrl]);

  const fail = (why) => { if (!done.current) { done.current = true; onFailed && onFailed(why); } };

  const onStage1 = (e) => {
    let m; try { m = JSON.parse(e.nativeEvent.data); } catch (_) { return; }
    if (!m || !m.__b24 || done.current) return;
    if (m.type === 'seen') { dbg('s1 ' + m.t + 's [' + (m.body || '') + '] frames=' + (m.total || 0) + ' btns=' + (m.cands || 0) + ' clicks=' + (m.clicks || 0));
      if (m.t >= 6 && /not available|not started|not live|starts in|coming soon/i.test(m.body || '')) fail('Stream not available yet. The match has not started.');
      return; }
    if (m.type === 'player' && !playerUrl) { dbg('s1 player ok via ' + (m.how || '?')); setPlayerUrl(String(m.url).replace(/(\/\/[^\/]*kora-plus)\.app/, '$1.li').split('&amp;').join('&').trim()); }
  };

  useEffect(() => {
    if (!playerUrl) return;
    (async () => {
      try {
        const om = playerUrl.match(/^https?:\/\/[^\/]+/);
        const origin = (om ? om[0] : '') + '/';
        dbg('s2 fetching ' + playerUrl.replace(/^https?:\/\//, '').slice(0, 170));
        const res = await xhrGet(playerUrl, { Referer: 'https://golygoals.com/', 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/120.0.6099.43 Mobile Safari/537.36', 'Sec-Fetch-Dest': 'iframe', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site' });
        const html = res.text;
        dbg('s2 frame fetch ' + res.status + ', ' + html.length + 'b');
        if (done.current) return;
        let stream = null, exp = null;
        const re = /\btoken:\s*["']([^"']+)["']/g; let m;
        while ((m = re.exec(html))) {
          let d = ''; try { d = b64decode(m[1]); } catch (_) {}
          if (/^https?:\/\//.test(d)) { stream = d; break; }
        }
        if (!stream) { dbg('s2 no token. html: ' + html.slice(0, 120).replace(/\s+/g, ' ')); return fail('no token in player page'); }
        const em = (html.match(/\bexp:\s*(\d{9,11})/) || stream.match(/[?&]exp=(\d+)/));
        if (em) exp = +em[1] * 1000;
        dbg('s2 decoded: ' + stream.replace(/^https?:\/\//, '').slice(0, 50));
        const mr = await xhrGet(stream, { Referer: origin, 'User-Agent': UA });
        const body = mr.text;
        dbg('s3 manifest ' + mr.status + ' ' + body.slice(0, 7).replace(/\s+/g, ' '));
        if (done.current) return;
        if (!/^\s*#EXTM3U/.test(body)) return fail('manifest ' + mr.status);
        done.current = true;
        onResolved && onResolved({ url: stream, referer: origin, expires: exp, frame: playerUrl });
      } catch (err) {
        dbg('s2 error: ' + (err && err.name) + ': ' + String((err && err.original && err.original.message) || (err && err.message) || err).slice(0, 120));
        try { const c = await fetch('https://www.gstatic.com/generate_204'); dbg('control fetch ok ' + c.status + ' | player host fails'); } catch (e2) { dbg('control fetch FAILS too: ' + String(e2 && e2.message || e2).slice(0, 60)); }
        fail('fetch error');
      }
    })();
  }, [playerUrl]);

  const allow = (req) => req.isTopFrame === false || req.url === matchUrl || req.url === 'about:blank';

  return (
    <View pointerEvents="none" style={hidden}>
      {!playerUrl ? (
        <WebView
          {...webProps}
          source={{ uri: matchUrl }}
          injectedJavaScriptBeforeContentLoaded={PLAYER_FINDER_JS}
          injectedJavaScript={PLAYER_FINDER_JS}
          onShouldStartLoadWithRequest={allow}
          onMessage={onStage1}
          onError={() => fail('s1 webview error')}
        />
      ) : null}
    </View>
  );
}

const LIST_JS = `
(function () {
  var n = 0, iv = setInterval(function () {
    var rows = document.querySelectorAll('.match-row a[href]');
    if (rows.length || ++n > 40) {
      clearInterval(iv);
      var list = [].slice.call(document.querySelectorAll('.match-row')).map(function (r) {
        var a = r.querySelector('a.row-link') || r.querySelector('a[href]') || (r.tagName === 'A' ? r : null);
        return a ? { title: r.innerText.replace(/\\s+/g, ' ').trim(), url: a.href, live: r.classList.contains('is-live') } : null;
      }).filter(Boolean);
      window.ReactNativeWebView.postMessage(JSON.stringify({ __b24list: 1, list: list, diag: { href: location.href, title: document.title, rows: document.querySelectorAll('.match-row').length, links: document.querySelectorAll('.match-row a[href]').length, attrs: (function () { var r = document.querySelector('.match-row'); if (!r) return ''; var o = []; [r].concat([].slice.call(r.querySelectorAll('*')).slice(0, 12)).forEach(function (e) { var a = [].slice.call(e.attributes).filter(function (x) { return x.name !== 'style'; }).map(function (x) { return x.name + '=' + String(x.value).slice(0, 40); }).join(' '); o.push(e.tagName.toLowerCase() + '[' + a + ']'); }); return o.join(' > ').slice(0, 600); })(), row: ((document.querySelector('.match-row') || {}).outerHTML || '').replace(/\\s+/g, ' ').slice(0, 260), body: ((document.body && document.body.innerText) || '').replace(/\\s+/g, ' ').slice(0, 80) } }));
    }
  }, 500);
})();
true;
`;

// Scrapes the match list. onList([{ title, url, live }])
export function MatchListScraper({ onList, onFailed, listUrl = 'https://total-sport.org/' }) {
  const ref = useRef(false);
  return (
    <View pointerEvents="none" style={hidden}>
      <WebView
        source={{ uri: listUrl }}
        userAgent={UA}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        injectedJavaScript={LIST_JS}
        onMessage={(e) => {
          if (ref.current) return;
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.__b24list) { ref.current = true; m.list.length ? onList(m.list) : onFailed && onFailed('ATTRS ' + ((m.diag && m.diag.attrs) || '') + ' || ROW ' + ((m.diag && m.diag.row) || '') + ' || links=' + ((m.diag && m.diag.links) || 0)); }
          } catch (_) {}
        }}
        onError={(e) => onFailed && onFailed('webview error: ' + ((e && e.nativeEvent && e.nativeEvent.description) || ''))}
      />
    </View>
  );
}
