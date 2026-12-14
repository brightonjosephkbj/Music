// Injected into the hidden match-page WebView (main frame only on Android).
// Reports { type: 'player', url, how } as soon as the player iframe URL appears.
export const PLAYER_FINDER_JS = String.raw`
(function () {
  if (window.__b24pf) return true;
  window.__b24pf = true;
  var PLAYER_RE = /(frame\.php|framecenter)/i;
  var AD_RE = /crwdcntrl|dtscout|dyntrack|doubleclick|googlesyndication|histats|onaudience|rtmark|mrktmtrcs|staty\.online|acscdn/i;
  var BAD_BTN = /all matches|back|fullscreen|unmute|close|login|sign|download|telegram|whatsapp|facebook|twitter|share/i;
  var sent = false, t0 = Date.now(), n = 0, clicks = 0, lastClick = 0;

  function post(o) { o.__b24 = 1; try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} }
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return String(u || ''); } }
  function isPlayer(u) {
    u = String(u || '');
    if (!PLAYER_RE.test(u) || AD_RE.test(u)) return false;
    if (u.indexOf(String.fromCharCode(36) + '{') >= 0) return false;
    if (/frame\.php/i.test(u) && !/[?&]ch=[^&]/.test(u)) return false;
    return true;
  }
  function found(u, how) {
    if (sent) return;
    u = abs(u);
    if (!isPlayer(u)) return;
    sent = true;
    post({ type: 'player', url: u, how: how });
  }

  // 1. catch the URL the moment the site assigns it, and stop that iframe from loading it
  try {
    var d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
    if (d && d.set) {
      Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
        configurable: true, enumerable: d.enumerable, get: d.get,
        set: function (v) { if (isPlayer(v)) { found(v, 'src-setter'); return; } return d.set.call(this, v); }
      });
    }
  } catch (e) {}
  try {
    var oSet = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (k, v) {
      if (this.tagName === 'IFRAME' && /^(src|data-src)$/i.test(k) && isPlayer(v)) { found(v, 'setAttribute'); return; }
      return oSet.apply(this, arguments);
    };
  } catch (e) {}
  try { window.open = function () { return null; }; } catch (e) {}

  // 2. iframes inserted as HTML
  function scanNode(node) {
    if (!node || node.nodeType !== 1) return;
    var list = node.tagName === 'IFRAME' ? [node] : [].slice.call(node.querySelectorAll ? node.querySelectorAll('iframe') : []);
    list.forEach(function (f) {
      var u = f.getAttribute('src') || f.getAttribute('data-src') || '';
      if (isPlayer(u)) {
        found(u, 'observer');
        try { f.parentNode && f.parentNode.removeChild(f); } catch (e) {}
      }
    });
  }
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        for (var j = 0; j < muts[i].addedNodes.length; j++) scanNode(muts[i].addedNodes[j]);
      }
    }).observe(document, { childList: true, subtree: true });
  } catch (e) {}

  // 3. polling fallback: same-origin nested iframes + raw HTML
  function walk(doc, out, depth) {
    if (depth > 4) return;
    var fr = doc.querySelectorAll('iframe');
    for (var i = 0; i < fr.length; i++) {
      var s = fr[i].getAttribute('src') || fr[i].getAttribute('data-src') || '';
      if (s) out.push(abs(s));
      try { if (fr[i].contentDocument) walk(fr[i].contentDocument, out, depth + 1); } catch (e) {}
    }
  }
  function fromHtml() {
    if (!document.documentElement) return null;
    var h = document.documentElement.outerHTML.split('&amp;').join('&');
    var keys = ['frame.php', 'framecenter'];
    var tpl = String.fromCharCode(36) + '{';
    for (var k = 0; k < keys.length; k++) {
      var from = 0, idx;
      while ((idx = h.indexOf(keys[k], from)) >= 0) {
        from = idx + 1;
        var st = h.lastIndexOf('http', idx);
        if (st < 0 || idx - st > 120) continue;
        var e = st;
        while (e < h.length && [34, 39, 60, 62, 32].indexOf(h.charCodeAt(e)) < 0) e++;
        var cand = h.slice(st, e);
        if (cand.indexOf(tpl) >= 0) continue;
        if (keys[k] === 'frame.php' && !/[?&]ch=[^&]/.test(cand)) continue;
        return cand;
      }
    }
    return null;
  }

  // 4. tap channel buttons if nothing shows up
  function candidates() {
    var els = [].slice.call(document.querySelectorAll('button, a, [role=button], [class*=chan], [class*=server], [class*=source], [id*=chan], [id*=server]'));
    return els.filter(function (e) {
      var t = (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 30 || BAD_BTN.test(t)) return false;
      if (e.tagName === 'A') { try { if (new URL(e.href, location.href).host !== location.host) return false; } catch (x) { return false; } }
      return true;
    });
  }

  var tick = setInterval(function () {
    if (sent) { clearInterval(tick); return; }
    if (!document.documentElement) return;
    var out = [];
    try { walk(document, out, 0); } catch (e) {}
    var hit = out.filter(isPlayer)[0] || fromHtml();
    if (hit) { found(hit, 'poll'); clearInterval(tick); return; }
    var t = Math.round((Date.now() - t0) / 1000);
    var cands = [];
    try { cands = candidates(); } catch (e) {}
    if (t >= 5 && t - lastClick >= 2.5 && clicks < 8 && cands.length) {
      lastClick = t;
      try { cands[clicks % cands.length].click(); } catch (e) {}
      clicks++;
    }
    if (++n % 4 === 0) {
      var txt = ((document.body && document.body.innerText) || '').split(String.fromCharCode(10)).join(' ').slice(0, 80);
      post({ type: 'seen', t: t, total: out.length, cands: cands.length, clicks: clicks, body: txt });
    }
    if (t > 70) clearInterval(tick);
  }, 500);
})();
true;
`;
