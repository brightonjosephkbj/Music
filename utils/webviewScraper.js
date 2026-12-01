import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { ytHook, ytId } from './ytHook';

const UA = 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

let host = null;
let cur = null;
let chain = Promise.resolve();

// ---------- Wootly stream hooks (phase page -> embed) ----------
const PAGE_HOOK_OLD = String.raw`(function(){
  if (window.__b24p) return; window.__b24p = 1;
  var sent = false, clicked = false;
  var re = /wootly\.|\/e\/|embed/i;
  setInterval(function(){
    try {
      if (!clicked) {
        var btn = document.querySelector(".ada[data-host='1']") || document.querySelector(".ada");
        if (btn) { btn.removeAttribute("disabled"); btn.click(); clicked = true; }
      }
      document.querySelectorAll('iframe').forEach(function(f){
        var s = f.src || f.getAttribute('src') || '';
        if (!sent && s && re.test(s)) {
          sent = true;
          window.ReactNativeWebView.postMessage(JSON.stringify({ embed: s }));
        }
      });
    } catch(e){}
  }, 500);
})(); true;`;

const EMBED_HOOK = String.raw`(function(){
  if (window.__b24e) return; window.__b24e = 1;
  var sent = false;
  function send(u){
    if (sent || !u) return; sent = true;
    window.ReactNativeWebView.postMessage(JSON.stringify({ url: u }));
  }
  var re = /\.(m3u8|mp4)(\?|$)/i;
  setInterval(function(){
    try {
      performance.getEntriesByType('resource').forEach(function(e){
        if (re.test(e.name)) send(e.name);
      });
      document.querySelectorAll('video').forEach(function(v){
        var s = v.currentSrc || v.src;
        if (s && s.indexOf('blob:') !== 0) send(s);
        try { v.muted = true; v.play(); } catch(e){}
      });
      var b = document.querySelector('.vjs-big-play-button,.jw-icon-display,.play-button,#play');
      if (b) b.click();
    } catch(e){}
  }, 500);
})(); true;`;

// ---------- generic script runner (phase script) ----------
function wrapScript(script) {
  return String.raw`(function(){
  if (window.__b24s) return; window.__b24s = 1;
  var post = function(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); };
  (async function(){
    try { var r = await (${script}); post({ result: r }); }
    catch(e){ post({ error: String((e && e.message) || e) }); }
  })();
})(); true;`;
}

// ---------- Goojara page scripts (ported from the Rust CDP code) ----------
const POPULAR_JS = String.raw`(async () => {
  var deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    var results = [].slice.call(document.querySelectorAll('.mfeed a[href]'))
      .filter(function(a){ return a.querySelector('.im') && !a.querySelector('.it'); })
      .map(function(a){
        var im = a.querySelector('.im'); var img = a.querySelector('img');
        var title = (im.innerText || im.textContent || '').trim().replace(/\s+/g, ' ').replace(/\s+(DVD|HDTV|HDR)$/i, '');
        var p = img ? (img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src')) : null;
        if (p && p.indexOf('//') === 0) p = 'https:' + p;
        return { title: title, url: a.href, poster: p };
      })
      .filter(function(x){ return x.title && x.url && x.url.indexOf('goojara.to') > -1; });
    if (results.length) return results;
    await new Promise(function(r){ setTimeout(r, 250); });
  }
  return [];
})()`;

const searchJs = (q) => String.raw`(async () => {
  var input = document.querySelector('#shd');
  var box = document.querySelector('#res');
  if (!input || !box) throw new Error('Goojara search controls not found');
  box.innerHTML = '';
  input.value = ${JSON.stringify(q)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  var deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    var items = [].slice.call(box.querySelectorAll('.mfeed li a[href]')).filter(function(a){ return a.querySelector('.im'); });
    var results = items.map(function(a){
      var img = a.querySelector('.im img');
      var p = img ? (img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src')) : null;
      if (p && p.indexOf('//') === 0) p = 'https:' + p;
      return { title: (a.innerText || a.textContent || '').trim().replace(/\s+/g, ' '), url: a.href, poster: p };
    }).filter(function(x){ return x.title && x.url; });
    if (results.length) return results;
    await new Promise(function(r){ setTimeout(r, 150); });
  }
  return [];
})()`;

const DETAILS_JS = String.raw`(async () => {
  var deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    var t = (document.body && document.body.innerText) || '';
    if (document.readyState === 'complete' && t.length > 80) break;
    await new Promise(function(r){ setTimeout(r, 150); });
  }
  var text = (document.body && document.body.innerText) || '';
  var bc = text.match(/Movies\s*[\u2192>]\s*([^\n]+)/i);
  var movieName = ((bc && bc[1]) || document.title || '').replace(/^Watch\s+/i, '').trim();
  var norm = function(v){ return (v || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
  var posterImg = [].slice.call(document.images).find(function(i){
    return i.src.indexOf('md.goojara.to') > -1 && norm(i.alt) === norm(movieName);
  });
  var poster = posterImg ? posterImg.src : null;
  var rm = [].slice.call(text.matchAll(/\b(\d{1,4})\s*min(?:ute)?s?\b/gi)).find(function(m){ return Number(m[1]) > 0; });
  var duration = null;
  if (rm) {
    var mins = Number(rm[1]); var h = Math.floor(mins / 60); var r = mins % 60;
    duration = h ? (r ? (h + 'h ' + r + 'm') : (h + 'h')) : (r + 'm');
  }
  var cl = text.match(/Cast:\s*([^\n]+)/i);
  var cast = cl ? cl[1].split(',').map(function(n){ return n.trim(); }).filter(Boolean) : [];
  return { movie_name: movieName || null, poster: poster, duration: duration, link: location.href, cast: cast };
})()`;

// ---------- host component ----------
export function ScraperHost() {
  const [job, setJob] = useState(null);
  useEffect(() => { host = setJob; return () => { host = null; }; }, []);
  if (!job) return null;
  const hook = job.phase === 'yt' ? ytHook(job.vid, job.mode) : job.phase === 'page' ? PAGE_HOOK : job.phase === 'embed' ? EMBED_HOOK : null;
  const script = job.phase === 'script' ? wrapScript(job.script) : null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, top: 0, left: 0 }}>
      <WebView
        key={job.id + job.phase}
        source={{ uri: job.url, headers: job.referer ? { Referer: job.referer } : undefined }}
        userAgent={job && job.phase === 'yt' ? undefined : UA}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(req) =>
          job.phase === 'script' ? /goojara\.to/i.test(req.url) : true
        }
        injectedJavaScriptBeforeContentLoaded={hook || undefined}
        injectedJavaScript={hook || script}
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (!cur || cur.id !== job.id) return;
            if (m.error) cur.reject(new Error(m.error));
            else if (job.phase === 'script' && 'result' in m) cur.resolve(m.result);
            else if (m.embed && job.phase === 'page') {
              setJob({ id: job.id, phase: 'embed', url: m.embed, referer: job.url });
            } else if (m.url && job.phase === 'embed') cur.resolve(m.url);
              else if (m.yt && job.phase === 'yt') cur.resolve(m.yt);
          } catch (_) {}
        }}
        onError={() => cur && cur.reject(new Error('webview load failed'))}
        onHttpError={(e) => {
          if (e.nativeEvent.statusCode >= 500 && cur) cur.reject(new Error('http ' + e.nativeEvent.statusCode));
        }}
      />
    </View>
  );
}

// ---------- queue + runner ----------
function runJob(job, timeoutMs) {
  return new Promise((resolve, reject) => {
    if (!host) return reject(new Error('ScraperHost not mounted'));
    const id = Date.now() + Math.random();
    const done = (fn) => (v) => {
      if (!cur || cur.id !== id) return;
      clearTimeout(t); cur = null; host && host(null); fn(v);
    };
    const t = setTimeout(() => done(reject)(new Error('scrape timeout')), timeoutMs);
    cur = { id, resolve: done(resolve), reject: done(reject) };
    host({ ...job, id });
  });
}
function enqueue(fn) {
  const p = chain.then(fn);
  chain = p.catch(() => {});
  return p;
}

// ---------- public API ----------
export function scrapeMovie(movieUrl, timeoutMs = 30000) {
  return enqueue(() => runJob({ phase: 'page', url: movieUrl }, timeoutMs));
}

const BAD = /WOOTLY|LULUVDO|VIDSRC/i;
const toMovies = (arr) =>
  (arr || [])
    .filter((x) => x && x.title && x.url && !BAD.test(x.title))
    .map((x) => ({ movie_name: x.title, poster: x.poster || null, duration: null, link: x.url, cast: [] }));

export async function popularWeb() {
  const raw = await enqueue(() => runJob({ phase: 'script', url: 'https://ww1.goojara.to/watch-trends-popular', script: POPULAR_JS }, 30000));
  const list = toMovies(raw);
  if (!list.length) throw new Error('popular: no results');
  return list;
}

export async function searchWeb(query) {
  const raw = await enqueue(() => runJob({ phase: 'script', url: 'https://ww1.goojara.to/', script: searchJs(query) }, 30000));
  const q = query.toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);
  const list = toMovies(raw).map((m, i) => ({ m, i }));
  list.sort((a, b) => {
    const ta = a.m.movie_name.toLowerCase(), tb = b.m.movie_name.toLowerCase();
    const k = [
      [ta === q, tb === q],
      [ta.startsWith(q), tb.startsWith(q)],
      [ta.includes(q), tb.includes(q)],
    ];
    for (const [x, y] of k) if (x !== y) return y ? 1 : -1;
    const ca = terms.filter((t) => ta.includes(t)).length;
    const cb = terms.filter((t) => tb.includes(t)).length;
    if (ca !== cb) return cb - ca;
    return a.i - b.i;
  });
  return list.map((x) => x.m);
}

const detailsCache = new Map();
export async function detailsWeb(link) {
  if (detailsCache.has(link)) return detailsCache.get(link);
  const d = await enqueue(() => runJob({ phase: 'script', url: link, script: DETAILS_JS }, 30000));
  if (!d || !d.movie_name) throw new Error('details: empty');
  detailsCache.set(link, d);
  return d;
}

// ================= SERIES SUPPORT =================

// Page hook: works for movies (.ada) and episodes (#drl Wootly link)
const PAGE_HOOK = String.raw`(function(){
  if (window.__b24p) return; window.__b24p = 1;
  var sent = false, clicked = false, t0 = Date.now();
  var re = /wootly\.|\/e\/|embed/i;
  function post(u){ if (sent) return; sent = true; window.ReactNativeWebView.postMessage(JSON.stringify({ embed: u })); }
  setInterval(function(){
    try {
      if (!clicked) {
        var btn = document.querySelector(".ada[data-host='1']") || document.querySelector(".ada");
        if (btn) { btn.removeAttribute("disabled"); btn.click(); clicked = true; }
      }
      document.querySelectorAll('iframe').forEach(function(f){
        var u = f.src || f.getAttribute('src') || '';
        if (u && re.test(u)) post(u);
      });
      if (!sent && Date.now() - t0 > 5000) {
        var w = [].slice.call(document.querySelectorAll('#drl a.bcg')).find(function(a){ return /wootly/i.test(a.textContent); });
        if (w) post(w.href);
      }
    } catch(e){}
  }, 500);
})(); true;`;

const ITEM_JS = String.raw`
function mk(a){
  var path = ''; try { path = new URL(a.href).pathname; } catch(e){}
  var kind = path.charAt(1) === 'm' ? 'movie' : 'series';
  var st = a.querySelector('strong');
  var raw = (a.innerText || a.textContent || '').trim().replace(/\s+/g, ' ');
  var title = (kind === 'series' && st) ? st.textContent.trim() : raw.replace(/\s+(DVD|HDTV|HDR|CAM)$/i, '');
  var em = raw.match(/\((S\d+\.E\d+)\)/);
  var img = a.querySelector('img');
  var p = img ? (img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src')) : null;
  if (p && p.indexOf('//') === 0) p = 'https:' + p;
  return { title: title, url: a.href, poster: p, type: kind, episode: em ? em[1] : null };
}`;

const POPULAR_ALL_JS = String.raw`(async () => {
  ${ITEM_JS}
  var deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    var results = [].slice.call(document.querySelectorAll('.mfeed a[href]'))
      .filter(function(a){ return a.querySelector('.im,.it'); })
      .map(mk)
      .filter(function(x){ return x.title && x.url && x.url.indexOf('goojara.to') > -1; });
    if (results.length) return results;
    await new Promise(function(r){ setTimeout(r, 250); });
  }
  return [];
})()`;

const searchAllJs = (q) => String.raw`(async () => {
  ${ITEM_JS}
  var input = document.querySelector('#shd');
  var box = document.querySelector('#res');
  if (!input || !box) throw new Error('Goojara search controls not found');
  box.innerHTML = '';
  input.value = ${JSON.stringify(q)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  var deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    var results = [].slice.call(box.querySelectorAll('.mfeed li a[href]'))
      .filter(function(a){ return a.querySelector('.im,.it'); })
      .map(mk)
      .filter(function(x){ return x.title && x.url; });
    if (results.length) return results;
    await new Promise(function(r){ setTimeout(r, 150); });
  }
  return [];
})()`;

// Works on an episode page, or on a season page (?s=N) if it has the same layout
const SERIES_JS = String.raw`(async () => {
  var deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (document.readyState === 'complete' && document.querySelector('#sesh,#drop,#wai')) break;
    await new Promise(function(r){ setTimeout(r, 200); });
  }
  var q = function(s){ return [].slice.call(document.querySelectorAll(s)); };
  var abs = function(h){ try { return new URL(h, location.href).href; } catch(e){ return null; } };
  var wai = q('#wai a');
  var h1 = document.querySelector('h1');
  var title = '';
  if (wai.length > 1) title = wai[1].textContent.replace(/\s+S\d+\s*$/i, '').trim();
  if (!title && h1) title = h1.textContent.replace(/\s+S\d+(,\s*E\d+.*)?$/i, '').trim();
  var seasons = q('#drop a').map(function(a){ return { n: a.textContent.trim(), url: abs(a.getAttribute('href')) }; }).filter(function(x){ return x.url; });
  var ste = document.querySelector('#sesh a.ste');
  var season = ste ? (ste.textContent.match(/\d+/) || ['1'])[0] : null;
  var episodes = q('#sesh a').filter(function(a){ return !/\bste\b/.test(a.className); })
    .map(function(a){ return { n: a.textContent.trim(), url: abs(a.getAttribute('href')), current: /\bcrn\b/.test(a.className) }; })
    .filter(function(x){ return x.url; });
  var img = document.querySelector('#poster img');
  var poster = img ? img.src : null;
  var p = document.querySelector('.fimm p');
  var overview = p ? p.textContent.trim() : '';
  var text = (document.body && document.body.innerText) || '';
  var cl = text.match(/Cast:\s*([^\n]+)/i);
  var cast = cl ? cl[1].split(',').map(function(n){ return n.trim(); }).filter(Boolean) : [];
  return { title: title, poster: poster, overview: overview, cast: cast, season: season, seasons: seasons, episodes: episodes, link: location.href };
})()`;

function rank(items, query) {
  const q = query.toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);
  const list = items.map((m, i) => ({ m, i }));
  list.sort((a, b) => {
    const ta = a.m.movie_name.toLowerCase(), tb = b.m.movie_name.toLowerCase();
    const k = [[ta === q, tb === q], [ta.startsWith(q), tb.startsWith(q)], [ta.includes(q), tb.includes(q)]];
    for (const [x, y] of k) if (x !== y) return y ? 1 : -1;
    const ca = terms.filter((t) => ta.includes(t)).length;
    const cb = terms.filter((t) => tb.includes(t)).length;
    if (ca !== cb) return cb - ca;
    return a.i - b.i;
  });
  return list.map((x) => x.m);
}

// movies stay as-is; episodes collapse into one series entry per title
function toItems(arr) {
  const out = [];
  const seen = new Set();
  for (const x of arr || []) {
    if (!x || !x.title || !x.url || BAD.test(x.title)) continue;
    if (x.type === 'series') {
      const key = x.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
    }
    out.push({
      movie_name: x.title, poster: x.poster || null, duration: null, link: x.url, cast: [],
      type: x.type || 'movie', episode: x.episode || null,
    });
  }
  return out;
}

export async function popularAll() {
  const raw = await enqueue(() => runJob({ phase: 'script', url: 'https://ww1.goojara.to/watch-trends-popular', script: POPULAR_ALL_JS }, 30000));
  const list = toItems(raw);
  if (!list.length) throw new Error('popular: no results');
  return list;
}

export async function searchAll(query) {
  const raw = await enqueue(() => runJob({ phase: 'script', url: 'https://ww1.goojara.to/', script: searchAllJs(query) }, 30000));
  return rank(toItems(raw), query);
}

const seriesCache = new Map();
export async function seriesWeb(link) {
  if (seriesCache.has(link)) return seriesCache.get(link);
  const d = await enqueue(() => runJob({ phase: 'script', url: link, script: SERIES_JS }, 30000));
  if (!d || (!d.title && !(d.episodes || []).length)) throw new Error('series: empty');
  seriesCache.set(link, d);
  return d;
}

// ---------- 720pstream probe ----------
const PROBE_SCRIPT = String.raw`(async () => {
  var deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (document.readyState === 'complete' && document.body && document.body.innerText.length > 50) break;
    await new Promise(function(r){ setTimeout(r, 200); });
  }

  var networkRequests = [];
  try {
    performance.getEntriesByType('resource').forEach(function(e) {
      if (e.name) networkRequests.push(e.name);
    });
  } catch (err) {}

  var links = [];
  try {
    document.querySelectorAll('a').forEach(function(a) {
      var h = a.href || a.getAttribute('href') || '';
      var t = (a.innerText || a.textContent || '').trim().replace(/\s+/g, ' ');
      if (h) links.push({ href: h, text: t });
    });
  } catch (err) {}

  var iframes = [];
  try {
    document.querySelectorAll('iframe').forEach(function(f) {
      var s = f.src || f.getAttribute('src') || '';
      if (s) iframes.push(s);
    });
  } catch (err) {}

  var mediaSources = [];
  try {
    document.querySelectorAll('video, source').forEach(function(el) {
      var s = el.src || el.getAttribute('src') || '';
      if (s) mediaSources.push(s);
    });
  } catch (err) {}

  var html = '';
  try {
    html = (document.documentElement && document.documentElement.outerHTML) || '';
    if (html.length > 3000) html = html.substring(0, 3000);
  } catch (err) {}

  return {
    finalUrl: location.href,
    title: document.title || '',
    htmlSnippet: html,
    links: links,
    iframes: iframes,
    mediaSources: mediaSources,
    networkRequests: networkRequests
  };
})()`;

export async function probe720pstream() {
  // Step 1: Probe main page https://720pstream.cx
  const mainRaw = await enqueue(() => runJob({ url: 'https://720pstream.cx', script: PROBE_SCRIPT }, 35000));
  
  // Filter network requests for .m3u8, .mpd, /hls/, embed, api, json
  const interestingRe = /\.m3u8|\.mpd|\/hls\/|embed|api|json/i;
  const filterReqs = (arr) => (arr || []).filter(r => interestingRe.test(r));

  const mainFiltered = {
    ...mainRaw,
    interestingRequests: filterReqs(mainRaw.networkRequests)
  };

  // Find one real event page from mainRaw.links (never hardcoded)
  // Let's pick a link that looks like a match/event page or has a path
  const links = mainRaw.links || [];
  let eventLink = null;
  for (const l of links) {
    try {
      const u = new URL(l.href);
      if (u.hostname.includes('720pstream') && u.pathname !== '/' && u.pathname.length > 3) {
        eventLink = l.href;
        break;
      }
    } catch(e) {}
  }
  if (!eventLink && links.length > 0) {
    // fallback to any internal link
    for (const l of links) {
      if (l.href && l.href.includes('720pstream.cx') && l.href !== 'https://720pstream.cx/') {
        eventLink = l.href;
        break;
      }
    }
  }

  let eventFiltered = null;
  if (eventLink) {
    const eventRaw = await enqueue(() => runJob({ url: eventLink, script: PROBE_SCRIPT }, 35000));
    eventFiltered = {
      ...eventRaw,
      interestingRequests: filterReqs(eventRaw.networkRequests)
    };
  }

  return {
    mainPage: mainFiltered,
    eventPageUrl: eventLink,
    eventPage: eventFiltered,
    crossOriginNote: "Note on cross-origin iframe players: if the video stream is loaded inside a cross-origin iframe (e.g. third-party embed player), performance.getEntriesByType('resource') and network hooks inside the main document will NOT see the iframe's internal requests (.m3u8/segments) due to Same-Origin Policy restrictions, unless the injected JS or scraper hooks directly into the iframe document."
  };
}


export function ytResolve(videoUrl, mode = 'audio', timeoutMs = 20000) {
  const vid = ytId(videoUrl);
  if (!vid) return Promise.reject(new Error('not a youtube url'));
  return enqueue(() => runJob({ phase: 'yt', url: 'https://m.youtube.com/watch?v=' + vid, vid, mode }, timeoutMs));
}
