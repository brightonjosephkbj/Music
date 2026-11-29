import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  ActivityIndicator, FlatList, Modal, SafeAreaView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { preloadAdBlocker, shouldBlockAd } from '../../services/obsidianAdBlocker';

const HOME_URL = 'https://total-sport.org/';
const ACCENT = '#FF6B6B';


// Obsidian football WebView protection
const AD_HOSTS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'onclickads.net',
  'exoclick.com',
  'trafficjunky.net',
  'adsterra.com',
  'pushground.com',
  'adnxs.com',
  'taboola.com',
  'outbrain.com',
];

function isBlockedAdUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();

    return AD_HOSTS.some(domain =>
      host === domain || host.endsWith('.' + domain)
    );
  } catch (_) {
    return false;
  }
}

function shouldAllowNavigation(request, sourceUrl = HOME_URL) {
  const url = request?.url || '';

  if (!url) return false;
  if (/^(about:blank|blob:|data:)/i.test(url)) return true;
  if (!/^https?:\/\//i.test(url)) return false;

  return !isBlockedAdUrl(url) && !shouldBlockAd(url, sourceUrl);
}

const PLAYER_GUARD_SCRIPT = `
(function () {
  if (window.__obsidianAdGuard) return true;
  window.__obsidianAdGuard = true;

  var blocked = ${JSON.stringify(AD_HOSTS)};

  function isAd(url) {
    try {
      var host = new URL(url, location.href).hostname.toLowerCase();
      return blocked.some(function(domain) {
        return host === domain || host.endsWith('.' + domain);
      });
    } catch (_) {
      return false;
    }
  }

  // Stop known advertising links before navigation.
  document.addEventListener('click', function(event) {
    var node = event.target;

    while (node && node !== document) {
      if (node.tagName === 'A' && node.href && isAd(node.href)) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        return;
      }
      node = node.parentElement;
    }
  }, true);

  // Prevent advertising popups while keeping legitimate
  // new-window destinations in the current player.
  var originalOpen = window.open;

  window.open = function(url) {
    if (!url || isAd(url)) return null;

    try {
      window.location.assign(url);
    } catch (_) {}

    return null;
  };

  true;
})();
true;
`;

const SCAN_SCRIPT = `
(function () {
  if (window.__obsidianFootballFinder) return true;

  var cursor = 0;
  var seen = {};
  var scanning = false;
  var attempts = 0;

  function findNext() {
    if (scanning) return;

    var links = Array.from(document.querySelectorAll('a[href]'));
    var items = [];
    var scanned = 0;
    scanning = true;

    while (cursor < links.length && scanned < 60 && items.length < 6) {
      var a = links[cursor++];
      scanned++;

      var href = a.href || '';
      if (!/redirectus\\.net\\/us\\/us\\.html/i.test(href)) continue;
      if (seen[href]) continue;

      var title = (a.innerText || a.textContent || '')
        .replace(/\\s+/g, ' ').trim();
      if (!title) continue;

      seen[href] = true;

      var parent = a;
      for (var i = 0; i < 3 && parent.parentElement; i++) {
        parent = parent.parentElement;
      }

      var context = (parent.innerText || title)
        .replace(/\\s+/g, ' ').trim();

      var status = /\\blive\\b|\\bplaying\\b|\\bnow\\b/i.test(context)
        ? 'LIVE'
        : /\\bupcoming\\b|\\bscheduled\\b|\\bkick.?off\\b/i.test(context)
          ? 'UPCOMING'
          : 'MATCH';

      items.push({ title: title, url: href, status: status });
    }

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'batch',
      items: items,
      hasMore: cursor < links.length
    }));

    scanning = false;
  }

  window.__obsidianFindNext = findNext;
  window.__obsidianFootballFinder = true;

  var timer = setInterval(function () {
    attempts++;
    var links = Array.from(document.querySelectorAll('a[href]'));
    var found = links.some(function (a) {
      return /redirectus\\.net\\/us\\/us\\.html/i.test(a.href || '');
    });

    if (found) {
      clearInterval(timer);
      findNext();
    } else if (attempts >= 30) {
      clearInterval(timer);
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'diagnostic',
        page: location.href,
        title: document.title,
        links: links.length,
        samples: links.slice(0, 12).map(function (a) {
          return { text: (a.innerText || '').trim(), href: a.href };
        })
      }));
    }
  }, 1000);
})();
true;
`;


export default function FootballPlayer({ visible, onClose }) {
  const webViewRef = useRef(null);

  useEffect(() => {
    preloadAdBlocker();
  }, []);

  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [findingMore, setFindingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);
  const [diagnostic, setDiagnostic] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => {
    setMatches([]);
    setSelected(null);
    setLoading(true);
    setFindingMore(false);
    setHasMore(false);
    setError(false);
    setDiagnostic(null);
    setReloadKey(v => v + 1);
  }, []);

  const handleMessage = event => {
    try {
      const message = JSON.parse(event.nativeEvent.data);

      if (message.type === 'diagnostic') {
        setDiagnostic(message);
        setLoading(false);
        setFindingMore(false);
        setHasMore(false);
      } else if (message.type === 'player_inspect') {
        console.log('[Obsidian Player Inspection]', JSON.stringify(message, null, 2));
        setDiagnostic(message);
      } else if (message.type === 'batch') {
        const incoming = Array.isArray(message.items) ? message.items : [];

        setMatches(previous => {
          const known = new Set(previous.map(item => item.url));
          return previous.concat(incoming.filter(item => !known.has(item.url)));
        });

        setHasMore(Boolean(message.hasMore));
        setLoading(false);
        setFindingMore(false);
        setError(false);
      }
    } catch (_) {
      setLoading(false);
      setFindingMore(false);
      setError(true);
    }
  };

  const findMore = () => {
    if (!hasMore || findingMore || !webViewRef.current) return;

    setFindingMore(true);
    webViewRef.current.injectJavaScript(
      'window.__obsidianFindNext && window.__obsidianFindNext(); true;'
    );
  };

  const startPlayback = useCallback(() => {
    if (!webViewRef.current) return;

    const script = `
      (function () {
        var report = {
          type: 'player_inspect',
          page: location.href,
          title: document.title,
          frames: [],
          videos: []
        };

        function inspect(doc, depth) {
          if (!doc || depth > 3) return;

          Array.from(doc.querySelectorAll('iframe')).forEach(function(frame) {
            report.frames.push({
              src: frame.src,
              title: frame.title,
              width: frame.clientWidth,
              height: frame.clientHeight
            });

            try {
              if (frame.contentDocument) inspect(frame.contentDocument, depth + 1);
            } catch (_) {}
          });

          Array.from(doc.querySelectorAll('video')).forEach(function(video) {
            report.videos.push({
              src: video.src,
              currentSrc: video.currentSrc,
              readyState: video.readyState,
              paused: video.paused,
              width: video.clientWidth,
              height: video.clientHeight
            });
          });
        }

        inspect(document, 0);
        window.ReactNativeWebView.postMessage(JSON.stringify(report));
      })();
      true;
    `;

    webViewRef.current.injectJavaScript(script);
  }, []);

  const closePlayer = () => setSelected(null);

  const renderMatch = ({ item }) => (
    <TouchableOpacity
      style={styles.matchCard}
      onPress={() => setSelected(item)}
      activeOpacity={0.75}
    >
      <View style={styles.matchInfo}>
        <View style={styles.matchTop}>
          <View style={styles.sportLabel}>
            <Ionicons name="football-outline" size={13} color={ACCENT} />
            <Text style={styles.sportText}>FOOTBALL</Text>
          </View>
          <Text style={[
            styles.status,
            item.status === 'LIVE' && styles.liveStatus,
          ]}>
            {item.status}
          </Text>
        </View>
        <Text style={styles.matchTitle} numberOfLines={2}>
          {item.title}
        </Text>
      </View>
      <Ionicons name="play-circle" size={30} color={ACCENT} />
    </TouchableOpacity>
  );

  const listFooter = () => (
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
            <Text style={styles.subtitle}>
              {selected ? 'Match player' : 'Live matches and fixtures'}
            </Text>
          </View>

          <TouchableOpacity onPress={retry} style={styles.headerButton}>
            <Ionicons name="refresh" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {selected ? (
          <View style={styles.playerContainer}>
            <View style={styles.playerStage}>
              <WebView
                ref={webViewRef}
                  onMessage={handleMessage}
                key={selected.url}
                source={{ uri: selected.url }}
                onShouldStartLoadWithRequest={request =>
                  shouldAllowNavigation(request, selected.url)
                }
                injectedJavaScriptBeforeContentLoaded={PLAYER_GUARD_SCRIPT}
                style={styles.compactWebview}
                pointerEvents="none"
                javaScriptEnabled
                domStorageEnabled
                allowsFullscreenVideo
                mediaPlaybackRequiresUserAction={false}
                setSupportMultipleWindows={false}
              />
            </View>

            <TouchableOpacity
              style={styles.playMatchButton}
              onPress={startPlayback}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Play match"
            >
              <Ionicons name="play-circle" size={28} color="#111" />
              <Text style={styles.playMatchText}>PLAY MATCH</Text>
            </TouchableOpacity>

            <Text style={styles.playerHint}>
              Playback controlled by Obsidian
            </Text>
          </View>
        ) : (
          <>
            <WebView
              key={reloadKey}
              ref={webViewRef}
              source={{ uri: HOME_URL }}
              onShouldStartLoadWithRequest={shouldAllowNavigation}
              injectedJavaScriptBeforeContentLoaded={PLAYER_GUARD_SCRIPT}
              style={styles.hiddenWebView}
              javaScriptEnabled
              domStorageEnabled
              injectedJavaScript={SCAN_SCRIPT}
              onMessage={handleMessage}
              onError={() => {
                setLoading(false);
                setFindingMore(false);
                setError(true);
              }}
              onHttpError={event => {
                if (event.nativeEvent.statusCode >= 400) {
                  setLoading(false);
                  setFindingMore(false);
                  setError(true);
                }
              }}
            />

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
                <Text style={styles.message}>
                  {hasMore ? 'No matches in this section yet.' : 'No match links found.'}
                </Text>
                <Text style={styles.helper}>
                  {hasMore
                    ? 'Continue scanning the next section.'
                    : 'The provider may have changed its match page.'}
                </Text>
                {diagnostic && (
                  <Text selectable style={styles.diagnostic}>
                    Page: {diagnostic.page}
                    {"\n"}Title: {diagnostic.title}
                    {"\n"}Links found: {diagnostic.links}
                    {"\n"}Sample links: {JSON.stringify(diagnostic.samples, null, 2)}
                  </Text>
                )}
                {hasMore && !findingMore && (
                  <TouchableOpacity onPress={findMore} style={styles.retryButton}>
                    <Text style={styles.retryText}>Find more matches</Text>
                  </TouchableOpacity>
                )}
                {findingMore && (
                  <ActivityIndicator color={ACCENT} style={{ marginTop: 18 }} />
                )}
              </View>
            ) : (
              <FlatList
                data={matches}
                keyExtractor={item => item.url}
                renderItem={renderMatch}
                ListFooterComponent={listFooter}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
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
  headerButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { flex: 1, paddingHorizontal: 8 },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  subtitle: { color: '#888', fontSize: 11, marginTop: 3 },
  hiddenWebView: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    top: 0,
    left: 0,
  },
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
  matchInfo: { flex: 1 },
  matchTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  sportLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sportText: {
    color: '#999',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  status: { color: '#aaa', fontSize: 10, fontWeight: '800' },
  liveStatus: { color: ACCENT },
  matchTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  playerContainer: {
    flex: 1,
    backgroundColor: '#080808',
    padding: 16,
  },
  playerStage: {
    height: 190,
    width: '100%',
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: '#292929',
  },
  compactWebview: {
    flex: 1,
    backgroundColor: '#000',
  },
  playMatchButton: {
    minHeight: 62,
    marginTop: 20,
    borderRadius: 16,
    backgroundColor: ACCENT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 11,
  },
  playMatchText: {
    color: '#111',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 1,
  },
  playerHint: {
    color: '#888',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  message: {
    color: '#ddd',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 14,
    textAlign: 'center',
  },
  helper: {
    color: '#888',
    fontSize: 12,
    marginTop: 7,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: ACCENT,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
  },
  retryText: { color: '#111', fontWeight: '800' },
  footer: { alignItems: 'center', paddingVertical: 18 },
  findingMore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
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
