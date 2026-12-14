import MatchWaiting from './MatchWaiting';
import { Image } from 'react-native';
import { getUpcoming, findBanner, LEAGUES } from '../../services/footballApi';
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  ActivityIndicator, FlatList, Modal, SafeAreaView,
  StyleSheet, Text, TouchableOpacity, View, TextInput,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { VideoView, useVideoPlayer } from 'expo-video';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useRef as useRefFS } from 'react';
const SHOW_DEBUG = false;
import { Ionicons } from '@expo/vector-icons';
import { preloadAdBlocker, shouldBlockAd } from '../../services/obsidianAdBlocker';
import { StreamResolver, MatchListScraper } from './StreamResolver';

const HOME_URL = 'https://total-sport.org/';
const ACCENT = '#FF6B6B';

const AD_HOSTS = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
  'adservice.google.com', 'popads.net', 'popcash.net', 'propellerads.com',
  'onclickads.net', 'exoclick.com', 'trafficjunky.net', 'adsterra.com',
  'pushground.com', 'adnxs.com', 'taboola.com', 'outbrain.com',
];

function isBlockedAdUrl(rawUrl) {
  try {
    var host = new URL(rawUrl).hostname.toLowerCase();
    return AD_HOSTS.some(function(domain) {
      return host === domain || host.endsWith('.' + domain);
    });
  } catch (_) {
    return false;
  }
}

function shouldAllowNavigation(request, sourceUrl) {
  var url = (request && request.url) || '';
  if (!url) return false;
  if (/^(about:blank|blob:|data:)/i.test(url)) return true;
  if (!/^https?:\/\//i.test(url)) return false;
  return !isBlockedAdUrl(url) && !shouldBlockAd(url, sourceUrl || HOME_URL);
}

const PLAYER_GUARD_SCRIPT = '(function () {' +
  'if (window.__obsidianAdGuard) return true;' +
  'window.__obsidianAdGuard = true;' +
  'var blocked = ' + JSON.stringify(AD_HOSTS) + ';' +
  'function isAd(url) {' +
    'try {' +
      'var host = new URL(url, location.href).hostname.toLowerCase();' +
      'return blocked.some(function(domain) {' +
        'return host === domain || host.endsWith("." + domain);' +
      '});' +
    '} catch (_) { return false; }' +
  '}' +
  'document.addEventListener("click", function(event) {' +
    'var node = event.target;' +
    'while (node && node !== document) {' +
      'if (node.tagName === "A" && node.href && isAd(node.href)) {' +
        'event.preventDefault();' +
        'event.stopPropagation();' +
        'event.stopImmediatePropagation();' +
        'return;' +
      '}' +
      'node = node.parentElement;' +
    '}' +
  '}, true);' +
  'var originalOpen = window.open;' +
  'window.open = function(url) {' +
    'if (!url || isAd(url)) return null;' +
    'try { window.location.assign(url); } catch (_) {}' +
    'return null;' +
  '};' +
  'true;' +
'})();';

const SCAN_SCRIPT = '(function () {' +
  'if (window.__obsidianFootballFinder) return true;' +
  'var cursor = 0;' +
  'var seen = {};' +
  'var scanning = false;' +
  'var attempts = 0;' +
  'function findNext() {' +
    'if (scanning) return;' +
    'var links = Array.from(document.querySelectorAll("a[href]"));' +
    'var items = [];' +
    'var scanned = 0;' +
    'scanning = true;' +
    'while (cursor < links.length && scanned < 60 && items.length < 6) {' +
      'var a = links[cursor++];' +
      'scanned++;' +
      'var href = a.href || "";' +
      'if (!/redirectus\\.net\\/us\\/us\\.html/i.test(href)) continue;' +
      'if (seen[href]) continue;' +
      'var title = (a.innerText || a.textContent || "").replace(/\\s+/g, " ").trim();' +
      'if (!title) continue;' +
      'seen[href] = true;' +
      'var parent = a;' +
      'for (var i = 0; i < 3 && parent.parentElement; i++) {' +
        'parent = parent.parentElement;' +
      '}' +
      'var context = (parent.innerText || title).replace(/\\s+/g, " ").trim();' +
      'var status = /\\blive\\b|\\bplaying\\b|\\bnow\\b/i.test(context) ? "LIVE" : "MATCH";' +
      'items.push({ title: title, url: href, status: status });' +
    '}' +
    'window.ReactNativeWebView.postMessage(JSON.stringify({' +
      'type: "batch",' +
      'items: items,' +
      'hasMore: cursor < links.length' +
    '}));' +
    'scanning = false;' +
  '}' +
  'window.__obsidianFindNext = findNext;' +
  'window.__obsidianFootballFinder = true;' +
  'var timer = setInterval(function () {' +
    'attempts++;' +
    'var links = Array.from(document.querySelectorAll("a[href]"));' +
    'var found = links.some(function (a) {' +
      'return /redirectus\\.net\\/us\\/us\\.html/i.test(a.href || "");' +
    '});' +
    'if (found) {' +
      'clearInterval(timer);' +
      'findNext();' +
    '} else if (attempts >= 30) {' +
      'clearInterval(timer);' +
      'window.ReactNativeWebView.postMessage(JSON.stringify({' +
        'type: "diagnostic",' +
        'page: location.href,' +
        'title: document.title,' +
        'links: links.length' +
      '}));' +
    '}' +
  '}, 1000);' +
'})();';

const EXTRACTOR_INJECTED_CSS = 
  'header, nav, footer, .navbar, .site-header, .header-container, .footer-container, ' +
  '.ads, .ad-container, .advertisement, iframe[src*="ad"], .social-share, ' +
  'div[class*="menu"], div[class*="sidebar"], div[class*="banner"] {' +
  '  display: none !important;' +
  '}' +
  'body, html, #app, .main-content, .player-container {' +
  '  background-color: #000000 !important;' +
  '  margin: 0 !important;' +
  '  padding: 0 !important;' +
  '  width: 100% !important;' +
  '  height: 100% !important;' +
  '  overflow: auto !important;' +
  '}' +
  'iframe, video {' +
  '  width: 100% !important;' +
  '  height: 100% !important;' +
  '  max-height: none !important;' +
  '  min-height: 400px !important;' +
  '  border: none !important;' +
  '  background: #000 !important;' +
  '}';

const EXTRACTOR_SCRIPT = '(function () {' +
  'if (window.__obsidianExtractorRunning) return;' +
  'window.__obsidianExtractorRunning = true;' +
  'var style = document.createElement("style");' +
  'style.type = "text/css";' +
  'style.innerHTML = ' + JSON.stringify(EXTRACTOR_INJECTED_CSS) + ';' +
  'document.head.appendChild(style);' +
  'var foundStreams = [];' +
  'function checkUrl(url) {' +
    'if (!url) return;' +
    'if (/(\\.m3u8|\\.mp4|\\.ts|playlist|manifest|m3u8|mpd)/i.test(url)) {' +
      'if (foundStreams.indexOf(url) === -1) {' +
        'foundStreams.push(url);' +
        'window.ReactNativeWebView.postMessage(JSON.stringify({' +
          'type: "stream_found",' +
          'url: url' +
        '}));' +
      '}' +
    '}' +
  '}' +
  'setInterval(function() {' +
    'var videos = document.querySelectorAll("video");' +
    'videos.forEach(function(v) {' +
      'if (v.src) checkUrl(v.src);' +
      'if (v.currentSrc) checkUrl(v.currentSrc);' +
      'var sources = v.querySelectorAll("source");' +
      'sources.forEach(function(s) { if (s.src) checkUrl(s.src); });' +
    '});' +
    'var iframes = document.querySelectorAll("iframe");' +
    'iframes.forEach(function(f) {' +
      'if (f.src) checkUrl(f.src);' +
    '});' +
  '}, 1500);' +
  'var origFetch = window.fetch;' +
  'if (origFetch) {' +
    'window.fetch = function() {' +
      'var url = arguments[0];' +
      'if (typeof url === "string") checkUrl(url);' +
      'else if (url && url.url) checkUrl(url.url);' +
      'return origFetch.apply(this, arguments);' +
    '};' +
  '}' +
  'var origOpen = XMLHttpRequest.prototype.open;' +
  'XMLHttpRequest.prototype.open = function(method, url) {' +
    'if (typeof url === "string") checkUrl(url);' +
    'return origOpen.apply(this, arguments);' +
  '};' +
  'function deepInspect(doc) {' +
    'try {' +
      'var scripts = doc.querySelectorAll("script");' +
      'scripts.forEach(function(s) {' +
        'var text = s.textContent || s.innerText || "";' +
        'var matches = text.match(/https?:\\/\\/[^"' + "'\\s]+\\.(m3u8|mp4|ts|m3u)/gi);" +
        'if (matches) {' +
          'matches.forEach(function(m) { checkUrl(m); });' +
        '}' +
      '});' +
      'doc.querySelectorAll("iframe").forEach(function(iframe) {' +
        'try {' +
          'if (iframe.contentDocument) deepInspect(iframe.contentDocument);' +
        '} catch (_) {}' +
      '});' +
    '} catch (_) {}' +
  '}' +
  'setInterval(function() {' +
    'deepInspect(document);' +
  '}, 3000);' +
  'window.ReactNativeWebView.postMessage(JSON.stringify({' +
    'type: "extractor_ready",' +
    'page: location.href' +
  '}));' +
'})();';

export default function FootballPlayer({ visible, onClose, target }) {
  const webViewRef = useRef(null);

  useEffect(function() {
    preloadAdBlocker();
  }, []);

  const [matches, setMatches] = useState([]);
  const [fixtures, setFixtures] = useState([]);
  useEffect(function() {
    if (visible) getUpcoming(LEAGUES, 100).then(setFixtures);
  }, [visible]);
  const [selected, setSelected] = useState(null);
  const [streamUrl, setStreamUrl] = useState('');
  const [streamReferer, setStreamReferer] = useState('');
  const [streamExpires, setStreamExpires] = useState(null);
  const [resolveFailed, setResolveFailed] = useState(false);
  const [resolveDebug, setResolveDebug] = useState('');
  const videoRef = useRefFS(null);
  const [resolveError, setResolveError] = useState('');
  const [listDebug, setListDebug] = useState('');
  const [resolveTry, setResolveTry] = useState(0);

  useEffect(function() {
    if (!streamExpires) return;
    var ms = streamExpires - Date.now() - 120000;
    if (ms < 5000) ms = 5000;
    var t = setTimeout(function() { setStreamUrl(''); setStreamReferer(''); setStreamExpires(null); }, ms);
    return function() { clearTimeout(t); };
  }, [streamExpires]);

  const player = useVideoPlayer(null, function(videoPlayer) {
    videoPlayer.loop = false;
  });

  useEffect(function() {
    if (streamUrl) {
      var source = streamReferer
        ? { uri: streamUrl, headers: { Referer: streamReferer, 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/120.0.6099.43 Mobile Safari/537.36' }, contentType: 'hls' }
        : { uri: streamUrl };
      player.replaceAsync(source)
        .then(function() { player.play(); })
        .catch(function(error) {
          console.warn('[Obsidian Video Player]', error);
        });
    } else {
      player.pause();
    }
  }, [streamUrl, streamReferer, player]);

  const [webViewReady, setWebViewReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [findingMore, setFindingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);
  const [diagnostic, setDiagnostic] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(function() {
    setMatches([]);
    setSelected(null);
    setStreamUrl('');
    setStreamReferer('');
    setStreamExpires(null);
    setResolveFailed(false);
    setWebViewReady(false);
    setLoading(true);
    setFindingMore(false);
    setHasMore(false);
    setError(false);
    setDiagnostic(null);
    setReloadKey(function(v) { return v + 1; });
  }, []);

  const handleMessage = function(event) {
    try {
      var message = JSON.parse(event.nativeEvent.data);

      if (message.type === 'stream_found') {
        console.log('[Obsidian Stream Extractor] Found stream:', message.url);
        if (message.url && !streamUrl) {
          setStreamUrl(message.url);
        }
      } else if (message.type === 'extractor_ready') {
        console.log('[Obsidian Extractor Ready on]:', message.page);
        setWebViewReady(true);
      } else if (message.type === 'diagnostic') {
        setDiagnostic(message);
        setLoading(false);
        setFindingMore(false);
      } else if (message.type === 'batch') {
        var incoming = Array.isArray(message.items) ? message.items : [];
        setMatches(function(previous) {
          var known = new Set(previous.map(function(item) { return item.url; }));
          return previous.concat(incoming.filter(function(item) { return !known.has(item.url); }));
        });
        setHasMore(Boolean(message.hasMore));
        setLoading(false);
        setFindingMore(false);
        setError(false);
      }
    } catch (_) {
      setLoading(false);
      setFindingMore(false);
    }
  };

  const findMore = function() {
    if (!hasMore || findingMore || !webViewRef.current) return;
    setFindingMore(true);
    webViewRef.current.injectJavaScript('window.__obsidianFindNext && window.__obsidianFindNext(); true;');
  };

  const closePlayer = function() {
    setSelected(null);
    setStreamUrl('');
    setWebViewReady(false);
    setStreamReferer('');
    setStreamExpires(null);
    setResolveFailed(false);
  };

  const opened = useRef(false);
  const [showList, setShowList] = useState(false);
  useEffect(function() {
    if (!target || showList || opened.current) return;
    var hit = matches.find(function(item) {
      return findBanner(item.title, [{ home: target.home, away: target.away, banner: 'x' }]);
    });
    if (hit) { opened.current = true; setSelected(hit); }
  }, [matches, target, showList]);

  const renderMatch = function({ item }) {
    const banner = findBanner(item.title, fixtures);
    return (
      <TouchableOpacity
        style={[styles.matchCard, banner && styles.bannerCard]}
        onPress={function() {
          setSelected(item);
          setResolveError('');
          setResolveDebug('');
          setStreamUrl('');
          setStreamReferer('');
          setStreamExpires(null);
          setResolveFailed(false);
          setWebViewReady(false);
        }}
        activeOpacity={0.75}
      >
        {banner ? <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        {banner ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} /> : null}
        <View style={styles.matchInfo}>
          <View style={styles.matchTop}>
            <View style={styles.sportLabel}>
              <Ionicons name="football-outline" size={13} color={ACCENT} />
              <Text style={styles.sportText}>FOOTBALL</Text>
            </View>
            <Text style={[styles.status, item.status === 'LIVE' && styles.liveStatus]}>
              {item.status}
            </Text>
          </View>
          <Text style={styles.matchTitle} numberOfLines={2}>{item.title}</Text>
        </View>
        <Ionicons name="play-circle" size={30} color={ACCENT} />
      </TouchableOpacity>
    );
  };

  const listFooter = function() {
    return (
      <View style={styles.footer}>
        {findingMore ? (
          <View style={styles.findingMore}>
            <ActivityIndicator size="small" color={ACCENT} />
            <Text style={styles.footerText}>Finding more matches…</Text>
          </View>
        ) : hasMore ? (
          <TouchableOpacity onPress={findMore} style={styles.moreButton}>
            <Ionicons name="add-circle-outline" size={18} color="#111" />
            <Text style={styles.moreButtonText}>Find more matches</Text>
          </TouchableOpacity>
        ) : matches.length > 0 ? (
          <Text style={styles.footerText}>You've reached the end.</Text>
        ) : null}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={selected ? closePlayer : onClose}
    >
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={selected ? closePlayer : onClose}
            style={styles.headerButton}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>

          <View style={styles.heading}>
            <Text style={styles.title} numberOfLines={1}>
              {selected ? selected.title : 'Live Football'}
            </Text>
            <Text style={styles.subtitle} numberOfLines={3}>
              {selected ? (streamUrl ? 'Playback controlled by Obsidian' : ((SHOW_DEBUG ? resolveDebug : '') || 'Embedded Live Match Webview')) : (listDebug || 'Live matches and fixtures')}
            </Text>
          </View>

          <TouchableOpacity onPress={retry} style={styles.headerButton}>
            <Ionicons name="refresh" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {selected ? (
          <View style={styles.playerContainer}>
            {streamUrl ? (
              <View style={styles.nativePlayerWrapper}>
                <VideoView ref={videoRef} allowsFullscreen onFullscreenEnter={function() { try { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(function() {}); } catch (e) {} }} onFullscreenExit={function() { try { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(function() {}); } catch (e) {} }}
                    player={player}
                    style={styles.nativeVideo}
                    nativeControls
                    contentFit="contain"
                  />
                <TouchableOpacity
                  style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.55)', padding: 8, borderRadius: 20 }}
                  onPress={function() { try { videoRef.current && videoRef.current.enterFullscreen(); } catch (e) {} }}>
                  <Ionicons name="expand" size={20} color="#fff" />
                </TouchableOpacity>
                <View style={styles.urlBar}>
                  <TextInput
                    style={styles.urlInput}
                    value={streamUrl}
                    editable={false}
                    selectTextOnFocus
                  />
                  <TouchableOpacity
                    style={styles.resetExtractButton}
                    onPress={function() { setStreamUrl(''); setStreamReferer(''); setStreamExpires(null); setResolveFailed(false); }}
                  >
                    <Ionicons name="reload" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={styles.switchSourceButton}
                  onPress={function() { setStreamUrl(''); setStreamReferer(''); setResolveFailed(true); }}
                >
                  <Ionicons name="browsers-outline" size={16} color="#fff" />
                  <Text style={styles.switchSourceText}>Show WebView</Text>
                </TouchableOpacity>
              </View>
            ) : !resolveFailed ? (
              <View style={styles.extractorWrapper}>
                <StreamResolver
                  key={selected.url + '#' + resolveTry}
                  matchUrl={selected.url}
                  onResolved={function(r) {
                    console.log('[StreamResolver] resolved', r.url, r.referer, r.expires);
                    setStreamReferer(r.referer || '');
                    setStreamExpires(r.expires);
                    setStreamUrl(r.url);
                  }}
                  onDebug={setResolveDebug}
                  onFailed={function(why) {
                    console.warn('[StreamResolver] failed:', why);
                    setResolveDebug(function(d) { return 'FAIL ' + why + ' | ' + d; });
                    setResolveError(why);
                  }}
                />
                <View style={styles.extractingOverlay}>
                  {resolveError ? (
                    <View style={{ alignItems: 'center', paddingHorizontal: 24 }}>
                      <Ionicons name="alert-circle-outline" size={36} color={ACCENT} />
                      <Text style={styles.extractingText}>Could not find the stream</Text>
                      <Text style={styles.extractingSubtext}>{resolveError}</Text>
                      <View style={{ flexDirection: 'row', marginTop: 16 }}>
                        <TouchableOpacity style={styles.playMatchButton} onPress={function() { setResolveError(''); setResolveDebug(''); setResolveTry(function(v) { return v + 1; }); }}>
                          <Text style={styles.playMatchButtonText}>RETRY</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.playMatchButton, { marginLeft: 12, backgroundColor: '#333' }]} onPress={function() { setResolveFailed(true); }}>
                          <Text style={[styles.playMatchButtonText, { color: '#fff' }]}>WEBVIEW</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <React.Fragment>
                      <ActivityIndicator size="large" color={ACCENT} />
                      <Text style={styles.extractingText}>Finding live stream...</Text>
                      <Text style={styles.extractingSubtext}>{SHOW_DEBUG ? resolveDebug : ''}</Text>
                    </React.Fragment>
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.extractorWrapper}>
                <WebView
                  ref={webViewRef}
                  onMessage={handleMessage}
                  key={selected.url}
                  source={{ uri: selected.url }}
                  onShouldStartLoadWithRequest={function(request) { return shouldAllowNavigation(request, selected.url); }}
                  injectedJavaScriptBeforeContentLoaded={PLAYER_GUARD_SCRIPT}
                  injectedJavaScript={EXTRACTOR_SCRIPT}
                  style={styles.fullscreenWebView}
                  javaScriptEnabled
                  domStorageEnabled
                  allowsFullscreenVideo
                  mediaPlaybackRequiresUserAction={false}
                  setSupportMultipleWindows={false}
                />
                {!webViewReady && (
                  <View style={styles.extractingOverlay}>
                    <ActivityIndicator size="large" color={ACCENT} />
                    <Text style={styles.extractingText}>Loading live stream...</Text>
                    <Text style={styles.extractingSubtext}>Embedding player & removing site header</Text>
                  </View>
                )}
                
                <View style={styles.playerBottomBar}>
                  <TouchableOpacity
                    style={styles.playMatchButton}
                    onPress={function() {
                      if (streamUrl) return;
                      var ref = webViewRef.current;
                      if (ref) {
                        ref.injectJavaScript(
                          '(function() {' +
                          '  var v = document.querySelector("video");' +
                          '  if (v && v.src) {' +
                          '    window.ReactNativeWebView.postMessage(JSON.stringify({ type: "stream_found", url: v.src }));' +
                          '  }' +
                          '})();' +
                          'true;'
                        );
                      }
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.playMatchButtonText}>PLAY MATCH</Text>
                  </TouchableOpacity>
                  <Text style={styles.playbackFooterText}>Playback controlled by Obsidian</Text>
                </View>
              </View>
            )}
          </View>
        ) : (
          <React.Fragment>
            <MatchListScraper
              key={reloadKey}
              listUrl={HOME_URL}
              onList={function(list) {
                var items = list.map(function(m) {
                  return {
                    title: m.title.replace(/^[^A-Za-z0-9]+/, '').replace(/\s+LIVE$/i, ''),
                    url: m.url,
                    status: m.live ? 'LIVE' : 'MATCH',
                  };
                });
                items.sort(function(a, b) { return (a.status === 'LIVE' ? 0 : 1) - (b.status === 'LIVE' ? 0 : 1); });
                setMatches(items);
                setHasMore(false);
                setLoading(false);
                setError(false);
              }}
              onFailed={function(why) { setListDebug(String(why).slice(0, 1200)); setLoading(false); setFindingMore(false); setError(true); }}
            />

            {target && !showList && !opened.current ? (
              <MatchWaiting match={target} checking={loading} onRecheck={retry}
                onList={function() { setShowList(true); }} onBack={onClose} />
            ) : null}
            <View style={styles.listHeader}>
              <Text style={styles.sectionTitle}>Matches</Text>
              <Text style={styles.count}>{matches.length} found</Text>
            </View>

            {loading ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={ACCENT} />
                <Text style={styles.message}>Finding first matches…</Text>
              </View>
            ) : error ? (
              <View style={styles.center}>
                <Ionicons name="cloud-offline-outline" size={38} color="#888" />
                <Text style={styles.message}>Couldn't load matches.</Text>
                <TouchableOpacity onPress={retry} style={styles.retryButton}>
                  <Text style={styles.retryText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : matches.length === 0 ? (
              <View style={styles.center}>
                <Ionicons name="football-outline" size={38} color="#888" />
                <Text style={styles.message}>No match links found.</Text>
              </View>
            ) : (
              <FlatList
                data={matches}
                keyExtractor={function(item) { return item.url; }}
                renderItem={renderMatch}
                ListFooterComponent={listFooter}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator={false}
              />
            )}
          </React.Fragment>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#080808' },
  header: {
    minHeight: 64,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#292929',
  },
  headerButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, paddingHorizontal: 8 },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  subtitle: { color: '#888', fontSize: 11, marginTop: 3 },
  hiddenWebView: { position: 'absolute', width: 1, height: 1, opacity: 0, top: 0, left: 0 },
  listHeader: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  count: { color: '#888', fontSize: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 30 },
  matchCard: {
    minHeight: 94,
    padding: 15,
    marginBottom: 11,
    borderRadius: 15,
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: '#292929',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerCard: { minHeight: 150, overflow: 'hidden', alignItems: 'flex-end' },
  matchInfo: { flex: 1 },
  matchTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  sportLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sportText: { color: '#999', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  status: { color: '#aaa', fontSize: 10, fontWeight: '800' },
  liveStatus: { color: ACCENT },
  matchTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  playerContainer: { flex: 1, backgroundColor: '#080808', position: 'relative' },
  nativePlayerWrapper: { flex: 1, width: '100%', backgroundColor: '#000', position: 'relative' },
  nativeVideo: { flex: 1, width: '100%', height: '100%' },
  urlBar: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#333',
    gap: 8,
  },
  urlInput: {
    flex: 1,
    color: '#fff',
    fontSize: 11,
    paddingHorizontal: 8,
  },
  resetExtractButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchSourceButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  switchSourceText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  extractorWrapper: { flex: 1, position: 'relative', backgroundColor: '#000' },
  fullscreenWebView: { flex: 1, backgroundColor: '#000' },
  extractingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#080808',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 10,
  },
  extractingText: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 16 },
  extractingSubtext: { color: '#888', fontSize: 12, marginTop: 6, textAlign: 'center' },
  playerBottomBar: {
    padding: 16,
    backgroundColor: '#0c0c0c',
    borderTopWidth: 1,
    borderTopColor: '#222',
    alignItems: 'center',
  },
  playMatchButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#FF6B6B',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6B6B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  playMatchButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  playbackFooterText: {
    color: '#777',
    fontSize: 11,
    marginTop: 10,
    fontWeight: '600',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  message: { color: '#ddd', fontSize: 15, fontWeight: '600', marginTop: 14, textAlign: 'center' },
  retryButton: { marginTop: 20, backgroundColor: ACCENT, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22 },
  retryText: { color: '#111', fontWeight: '800' },
  footer: { alignItems: 'center', paddingVertical: 18 },
  findingMore: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  footerText: { color: '#888', fontSize: 12 },
  moreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ACCENT,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  moreButtonText: { color: '#111', fontSize: 13, fontWeight: '800' },
});
