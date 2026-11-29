import React, { useState, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  ThrothBrowserView,
  ThrothBrowserController,
  searchThroth,
  searchMoviesThroth,
  extractMovieThroth,
} from '../modules/throth-media';
import { probe720pstream, ScraperHost } from '../utils/webviewScraper';

export default function ThrothTestScreen() {
  // Browser & Controller state
  const browserRef = useRef(null);
  const controller = useRef(new ThrothBrowserController(browserRef)).current;
  
  const [browserUrl, setBrowserUrl] = useState('https://720pstream.cx');
  const [customHtml, setCustomHtml] = useState(
    '<html><body><h2>ThrothBrowserView Test</h2><script>console.log("Hello from console log!"); console.error("Hello from console error!");</script><button onclick="window.ReactNativeWebView.postMessage(JSON.stringify({type:\'ping\', text:\'bridge working\'}))">Send Bridge Message</button></body></html>'
  );
  const [useLocalHtml, setUseLocalHtml] = useState(true);
  const [logs, setLogs] = useState([]);
  const [lastMsg, setLastMsg] = useState('');
  const [evalScriptInput, setEvalScriptInput] = useState('document.title');
  const [evalResultDisplay, setEvalResultDisplay] = useState('');

  // Probe state
  const [loadingProbe, setLoadingProbe] = useState(false);
  const [probeResult, setProbeResult] = useState('');

  // Native JNI State
  const [searchQuery, setSearchQuery] = useState('action');
  const [movieQuery, setMovieQuery] = useState('matrix');
  const [searchResult, setSearchResult] = useState('');
  const [movieSearchResult, setMovieSearchResult] = useState([]);
  const [selectedMovieUrl, setSelectedMovieUrl] = useState('');
  const [movieExtractResult, setMovieExtractResult] = useState('');

  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingMovieSearch, setLoadingMovieSearch] = useState(false);
  const [loadingMovieExtract, setLoadingMovieExtract] = useState(false);
  const [loadingEval, setLoadingEval] = useState(false);

  const addLog = (msg) => {
    setLogs((prev) => [new Date().toLocaleTimeString() + ': ' + msg, ...prev.slice(0, 35)]);
  };

  const handleRunProbe = async () => {
    setLoadingProbe(true);
    setProbeResult('');
    addLog('Starting 720pstream probe...');
    try {
      const res = await probe720pstream();
      const txt = JSON.stringify(res, null, 2);
      setProbeResult(txt);
      addLog('720pstream probe completed successfully');
    } catch (err) {
      setProbeResult(`Error: ${err.message}`);
      addLog(`720pstream probe failed: ${err.message}`);
    } finally {
      setLoadingProbe(false);
    }
  };

  // 1. Native JNI Function Tests
  const testNativeSearch = async () => {
    setLoadingSearch(true);
    setSearchResult('');
    try {
      addLog(`Calling searchThroth("${searchQuery}")...`);
      const res = await searchThroth(searchQuery);
      setSearchResult(JSON.stringify(res, null, 2));
      addLog('searchThroth succeeded');
    } catch (err) {
      setSearchResult(`Error: ${err.message}`);
      addLog(`searchThroth failed: ${err.message}`);
    } finally {
      setLoadingSearch(false);
    }
  };

  const testNativeMovieSearch = async () => {
    setLoadingMovieSearch(true);
    setMovieSearchResult([]);
    setSelectedMovieUrl('');
    try {
      addLog(`Calling searchMoviesThroth("${movieQuery}")...`);
      const res = await searchMoviesThroth(movieQuery);
      const movies = Array.isArray(res) ? res : (res?.movies || []);
      setMovieSearchResult(movies);
      addLog(`searchMoviesThroth succeeded (${movies.length} movies found)`);
    } catch (err) {
      setMovieSearchResult([]);
      addLog(`searchMoviesThroth failed: ${err.message}`);
    } finally {
      setLoadingMovieSearch(false);
    }
  };

  const testNativeMovieExtract = async (urlToExtract) => {
    const targetUrl = urlToExtract || selectedMovieUrl;
    if (!targetUrl) {
      setMovieExtractResult('Error: No movie URL selected or provided.');
      return;
    }
    setLoadingMovieExtract(true);
    setMovieExtractResult('');
    try {
      addLog(`Calling extractMovieThroth("${targetUrl}")...`);
      const res = await extractMovieThroth(targetUrl);
      setMovieExtractResult(JSON.stringify(res, null, 2));
      addLog('extractMovieThroth succeeded');
    } catch (err) {
      setMovieExtractResult(`Error: ${err.message}`);
      addLog(`extractMovieThroth failed: ${err.message}`);
    } finally {
      setLoadingMovieExtract(false);
    }
  };

  // 2. ThrothBrowserView Controller & Bridge Tests
  const handleEvaluateJavaScript = async () => {
    setLoadingEval(true);
    setEvalResultDisplay('');
    try {
      addLog(`Evaluating JS via Controller: ${evalScriptInput}`);
      const res = await controller.evaluateJavaScript(evalScriptInput);
      const formatted = typeof res === 'object' ? JSON.stringify(res, null, 2) : String(res);
      setEvalResultDisplay(formatted);
      addLog(`evaluateJavaScript succeeded: ${formatted}`);
    } catch (err) {
      setEvalResultDisplay(`Error: ${err.message}`);
      addLog(`evaluateJavaScript failed: ${err.message}`);
    } finally {
      setLoadingEval(false);
    }
  };

  const handleLoadUrl = async () => {
    addLog(`Controller loading URL: ${browserUrl}`);
    try {
      await controller.loadUrl(browserUrl);
    } catch (e) {
      addLog(`loadUrl error: ${e.message}`);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.header}>Throth & ThrothBrowserView Integration Test</Text>

      {/* SECTION 1: Native JNI Tests (Separated) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>0. 720pstream.cx JS Probe (Debug)</Text>
        <Text style={styles.infoText}>
          Loads 720pstream.cx and a discovered event page via WebView scraper, dumping raw evidence, links, iframes, media sources, and network requests.
        </Text>
        <TouchableOpacity style={styles.button} onPress={handleRunProbe} disabled={loadingProbe}>
          {loadingProbe ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Run 720pstream Probe</Text>}
        </TouchableOpacity>
        {probeResult !== '' && (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.subHeader}>Probe Results JSON:</Text>
            <Text style={styles.resultBox}>{probeResult}</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Native JNI Throth Functions</Text>
        <Text style={styles.infoText}>
          Independent native module tests (running via JNI libthroth.so). Distinguishes native backend issues from browser issues.
        </Text>

        {/* searchThroth */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search query"
            placeholderTextColor="#888"
          />
          <TouchableOpacity style={styles.button} onPress={testNativeSearch}>
            {loadingSearch ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>searchThroth</Text>}
          </TouchableOpacity>
        </View>
        {searchResult !== '' && <Text style={styles.resultBox}>{searchResult}</Text>}

        {/* searchMoviesThroth & Selection Workflow */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={movieQuery}
            onChangeText={setMovieQuery}
            placeholder="Movie search query"
            placeholderTextColor="#888"
          />
          <TouchableOpacity style={styles.button} onPress={testNativeMovieSearch}>
            {loadingMovieSearch ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>searchMoviesThroth</Text>}
          </TouchableOpacity>
        </View>

        {movieSearchResult.length > 0 && (
          <View style={styles.movieListContainer}>
            <Text style={styles.subHeader}>Select a movie to extract streams:</Text>
            {movieSearchResult.map((movie, idx) => {
              const isSelected = selectedMovieUrl === movie.link;
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.movieItem, isSelected && styles.movieItemSelected]}
                  onPress={() => {
                    setSelectedMovieUrl(movie.link);
                    addLog(`Selected movie: ${movie.movie_name} (${movie.link})`);
                  }}
                >
                  <Text style={styles.movieTitle} numberOfLines={1}>
                    {idx + 1}. {movie.movie_name} {movie.duration ? `(${movie.duration})` : ''}
                  </Text>
                  <Text style={styles.movieLink} numberOfLines={1}>{movie.link}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* extractMovieThroth */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={selectedMovieUrl}
            onChangeText={setSelectedMovieUrl}
            placeholder="Selected movie link (or paste URL)"
            placeholderTextColor="#888"
          />
          <TouchableOpacity
            style={[styles.button, !selectedMovieUrl && styles.buttonDisabled]}
            onPress={() => testNativeMovieExtract()}
            disabled={!selectedMovieUrl || loadingMovieExtract}
          >
            {loadingMovieExtract ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>extractMovieThroth</Text>}
          </TouchableOpacity>
        </View>
        {movieExtractResult !== '' && <Text style={styles.resultBox}>{movieExtractResult}</Text>}
      </View>

      {/* SECTION 2: ThrothBrowserView & Controller Tests */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. ThrothBrowserView & ThrothBrowserController Test</Text>
        <Text style={styles.infoText}>
          Testing actual adapter implementation (`ThrothBrowserView` + `ThrothBrowserController`), including evaluateJavaScript result/error handling, navigation, and console/message forwarding.
        </Text>

        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.tabButton, useLocalHtml && styles.activeTab]}
            onPress={() => setUseLocalHtml(true)}
          >
            <Text style={styles.tabText}>Local HTML Test</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, !useLocalHtml && styles.activeTab]}
            onPress={() => {
              setUseLocalHtml(false);
              setBrowserUrl('https://goojara.to');
            }}
          >
            <Text style={styles.tabText}>Goojara.to (Internet Req.)</Text>
          </TouchableOpacity>
        </View>

        {!useLocalHtml && (
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={browserUrl}
              onChangeText={setBrowserUrl}
              placeholder="Enter URL"
              placeholderTextColor="#888"
            />
            <TouchableOpacity style={styles.button} onPress={handleLoadUrl}>
              <Text style={styles.buttonText}>Load URL</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ThrothBrowserView Instance */}
        <View style={styles.webviewContainer}>
          <ThrothBrowserView
            ref={browserRef}
            source={useLocalHtml ? { html: customHtml } : { uri: browserUrl }}
            style={styles.webview}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            onPageLoaded={(url) => addLog(`ThrothBrowserView page loaded: ${url}`)}
            onLoadingStateChange={(loading, url) => addLog(`Loading: ${loading}, URL: ${url}`)}
            onConsoleMessage={(msg, level) => addLog(`[Console ${level}] ${msg}`)}
            onMessage={(event) => {
              try {
                const data = JSON.parse(event.nativeEvent.data);
                if (data.type !== 'evalResult' && data.type !== 'evalError') {
                  setLastMsg(JSON.stringify(data, null, 2));
                  addLog(`Bridge onMessage: ${event.nativeEvent.data}`);
                }
              } catch (e) {
                setLastMsg(event.nativeEvent.data);
                addLog(`Bridge onMessage (raw): ${event.nativeEvent.data}`);
              }
            }}
          />
        </View>

        {/* evaluateJavaScript Test */}
        <Text style={styles.subHeader}>Test evaluateJavaScript() with Result & Error Handling:</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={evalScriptInput}
            onChangeText={setEvalScriptInput}
            placeholder="JS expression e.g. document.title or throw new Error('test')"
            placeholderTextColor="#888"
          />
          <TouchableOpacity style={styles.button} onPress={handleEvaluateJavaScript}>
            {loadingEval ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Evaluate JS</Text>}
          </TouchableOpacity>
        </View>
        {evalResultDisplay !== '' && <Text style={styles.resultBox}>{evalResultDisplay}</Text>}

        {lastMsg !== '' && (
          <View>
            <Text style={styles.subHeader}>Last Message Received:</Text>
            <Text style={styles.resultBox}>{lastMsg}</Text>
          </View>
        )}
      </View>

      {/* SECTION 3: Logs */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. Test Execution Logs</Text>
        <View style={styles.logBox}>
          {logs.length === 0 ? (
            <Text style={styles.logText}>No actions performed yet.</Text>
          ) : (
            logs.map((log, idx) => (
              <Text key={idx} style={styles.logText}>{log}</Text>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#4da6ff',
    marginBottom: 10,
  },
  subHeader: {
    fontSize: 13,
    color: '#ccc',
    marginTop: 8,
    marginBottom: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#aaa',
    marginBottom: 12,
    lineHeight: 16,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#2a2a2a',
    color: '#fff',
    paddingHorizontal: 10,
    borderRadius: 6,
    height: 40,
    marginRight: 8,
    fontSize: 13,
  },
  button: {
    backgroundColor: '#0066cc',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 6,
    height: 40,
  },
  buttonDisabled: {
    backgroundColor: '#444',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 12,
  },
  tabButton: {
    flex: 1,
    backgroundColor: '#2a2a2a',
    paddingVertical: 8,
    alignItems: 'center',
    marginRight: 4,
    borderRadius: 4,
  },
  activeTab: {
    backgroundColor: '#0066cc',
  },
  tabText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  movieListContainer: {
    backgroundColor: '#141414',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
  },
  movieItem: {
    padding: 8,
    borderRadius: 4,
    backgroundColor: '#222',
    marginBottom: 4,
  },
  movieItemSelected: {
    backgroundColor: '#004080',
    borderColor: '#4da6ff',
    borderWidth: 1,
  },
  movieTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  movieLink: {
    color: '#888',
    fontSize: 11,
  },
  webviewContainer: {
    height: 240,
    backgroundColor: '#000',
    borderRadius: 6,
    overflow: 'hidden',
    marginVertical: 8,
  },
  webview: {
    flex: 1,
  },
  resultBox: {
    backgroundColor: '#0a0a0a',
    color: '#00ffcc',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    padding: 8,
    borderRadius: 4,
    marginBottom: 8,
    maxHeight: 150,
  },
  logBox: {
    backgroundColor: '#0a0a0a',
    padding: 8,
    borderRadius: 4,
    maxHeight: 180,
  },
  logText: {
    color: '#aaa',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    marginBottom: 3,
  },
});
