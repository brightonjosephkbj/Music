import { requireNativeModule } from 'expo-modules-core';
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { WebView, WebViewProps } from 'react-native-webview';

const ThrothMedia = requireNativeModule('ThrothMedia');

// Throth's movie search drives a WebView over DevTools; release builds have WebView
// debugging off by default, so switch it on once when the module loads.
let __throthDebugOn = false;
try {
  ThrothMedia.setWebContentsDebuggingEnabled(true);
  __throthDebugOn = true;
} catch (e) {}

function parseNativeResult<T>(json: string): T {
  const result = JSON.parse(json);

  if (result && typeof result === 'object' && 'error' in result) {
    throw new Error(result.error);
  }

  return result as T;
}

export interface ThrothMovie {
  movie_name: string;
  poster: string | null;
  duration: string | null;
  link: string;
  cast: string[];
}

export async function searchThroth(query: string): Promise<any> {
  return parseNativeResult(await ThrothMedia.search(query));
}

export async function setWebContentsDebuggingEnabled(enabled: boolean): Promise<boolean> {
  try {
    return await ThrothMedia.setWebContentsDebuggingEnabled(enabled);
  } catch (e) {
    return false;
  }
}

export async function diagnoseCdpThroth(): Promise<any> {
  return parseNativeResult(await ThrothMedia.diagnoseCdp());
}

export async function searchMoviesThroth(query: string): Promise<ThrothMovie[]> {
  return parseNativeResult(await ThrothMedia.movieSearch(query));
}

export async function popularMoviesThroth(): Promise<ThrothMovie[]> {
  const list = parseNativeResult<ThrothMovie[]>(await ThrothMedia.popular());
  return list.filter((m) => m.movie_name && !m.movie_name.startsWith('Access denied'));
}

export async function movieDetailsThroth(movieUrl: string): Promise<ThrothMovie> {
  return parseNativeResult<ThrothMovie>(await ThrothMedia.movieDetails(movieUrl));
}

export interface ThrothTrack {
  title: string;
  creator: string | null;
  url: string;
  artwork_url: string | null;
  duration_ms: number | null;
}

export interface ThrothStreamFormat {
  format_id: string;
  container: string | null;
  mime_type: string | null;
  direct_url: string | null;
}

export async function musicSearchThroth(query: string): Promise<ThrothTrack[]> {
  return parseNativeResult<ThrothTrack[]>(await ThrothMedia.musicSearch(query));
}

export async function musicStreamThroth(
  trackUrl: string
): Promise<{ availability: string; message: string | null; formats: ThrothStreamFormat[] }> {
  return parseNativeResult(await ThrothMedia.musicStream(trackUrl));
}

export async function musicDownloadThroth(
  trackUrl: string,
  title: string,
  outDir: string
): Promise<{ path: string; format_id: string }> {
  return parseNativeResult(await ThrothMedia.musicDownload(trackUrl, title, outDir));
}

export async function extractMovieThroth(movieUrl: string): Promise<any> {
  return parseNativeResult(await ThrothMedia.movieExtract(movieUrl));
}

export interface ThrothBrowserProps extends Omit<WebViewProps, 'source'> {
  url?: string;
  source?: WebViewProps['source'];
  onPageLoaded?: (url: string) => void;
  onLoadingStateChange?: (loading: boolean, url: string) => void;
  onConsoleMessage?: (message: string, level: string) => void;
}

export class ThrothBrowserController {
  private viewRef: React.RefObject<any>;

  constructor(viewRef: React.RefObject<any>) {
    this.viewRef = viewRef;
  }

  async loadUrl(url: string): Promise<void> {
    const encodedUrl = encodeURI(url);
    if (this.viewRef.current && typeof this.viewRef.current.injectJavaScript === 'function') {
      this.viewRef.current.injectJavaScript(`window.location.href = ${JSON.stringify(encodedUrl)}; true;`);
    }
  }

  async goBack(): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.goBack === 'function') {
      this.viewRef.current.goBack();
    }
  }

  async goForward(): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.goForward === 'function') {
      this.viewRef.current.goForward();
    }
  }

  async reload(): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.reload === 'function') {
      this.viewRef.current.reload();
    }
  }

  async evaluateJavaScript(script: string): Promise<any> {
    if (this.viewRef.current && typeof this.viewRef.current.evaluateJavaScript === 'function') {
      return await this.viewRef.current.evaluateJavaScript(script);
    }
    throw new Error('ThrothBrowserView ref not ready or evaluateJavaScript not available');
  }

  async callDevToolsMethod(method: string, params?: Record<string, any>): Promise<any> {
    console.warn(`callDevToolsMethod("${method}") is not supported in React Native WebView (CDP is unavailable).`);
    throw new Error(`Unsupported DevTools method: ${method}. CDP is not supported in WebView migration.`);
  }
}

export const ThrothBrowserView = forwardRef<any, ThrothBrowserProps>((props, ref) => {
  const webViewRef = useRef<any>(null);
  const pendingRequests = useRef<Map<string, { resolve: (val: any) => void; reject: (err: any) => void; timer: any }>>(new Map());

  const clearAllPending = (errMessage: string) => {
    pendingRequests.current.forEach((req) => {
      clearTimeout(req.timer);
      req.reject(new Error(errMessage));
    });
    pendingRequests.current.clear();
  };

  useEffect(() => {
    return () => {
      clearAllPending('ThrothBrowserView unmounted');
    };
  }, []);

  useImperativeHandle(ref, () => ({
    loadUrl: (url: string) => {
      const encodedUrl = encodeURI(url);
      clearAllPending('Navigation / loadUrl called');
      webViewRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(encodedUrl)}; true;`);
    },
    goBack: () => {
      clearAllPending('Navigation goBack called');
      webViewRef.current?.goBack();
    },
    goForward: () => {
      clearAllPending('Navigation goForward called');
      webViewRef.current?.goForward();
    },
    reload: () => {
      clearAllPending('Navigation reload called');
      webViewRef.current?.reload();
    },
    injectJavaScript: (script: string) => webViewRef.current?.injectJavaScript(script),
    evaluateJavaScript: (script: string, timeoutMs = 15000): Promise<any> => {
      return new Promise((resolve, reject) => {
        const requestId = 'req_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now();
        
        const timer = setTimeout(() => {
          if (pendingRequests.current.has(requestId)) {
            pendingRequests.current.delete(requestId);
            reject(new Error('JavaScript evaluation timed out'));
          }
        }, timeoutMs);

        pendingRequests.current.set(requestId, { resolve, reject, timer });

        const safeStringify = (val: any): string => {
          try {
            const seen = new WeakSet();
            return JSON.stringify(val, (key, value) => {
              if (typeof value === 'bigint') {
                return value.toString();
              }
              if (value === undefined) {
                return null;
              }
              if (typeof value === 'object' && value !== null) {
                if (seen.has(value)) {
                  return '[Circular]';
                }
                seen.add(value);
              }
              return value;
            });
          } catch (e) {
            return JSON.stringify({ error: 'Serialization failed: ' + (e instanceof Error ? e.message : String(e)) });
          }
        };

        const wrappedScript = `
          (function() {
            try {
              const res = eval(${JSON.stringify(script)});
              Promise.resolve(res).then(
                resolvedVal => {
                  try {
                    const serialized = ${safeStringify.toString()}(resolvedVal);
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'evalResult', requestId: ${JSON.stringify(requestId)}, resultJson: serialized }));
                  } catch (serErr) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'evalError', requestId: ${JSON.stringify(requestId)}, error: 'Serialization error: ' + (serErr ? serErr.toString() : 'unknown') }));
                  }
                },
                err => {
                  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'evalError', requestId: ${JSON.stringify(requestId)}, error: err ? (err.stack || err.toString()) : 'Unknown error' }));
                }
              );
            } catch(e) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'evalError', requestId: ${JSON.stringify(requestId)}, error: e ? (e.stack || e.toString()) : 'Unknown error' }));
            }
          })();
          true;
        `;

        if (webViewRef.current) {
          webViewRef.current.injectJavaScript(wrappedScript);
        } else {
          clearTimeout(timer);
          pendingRequests.current.delete(requestId);
          reject(new Error('WebView ref not available'));
        }
      });
    }
  }));

  const {
    url,
    source,
    onLoad,
    onLoadStart,
    onLoadEnd,
    onMessage,
    onPageLoaded,
    onLoadingStateChange,
    onConsoleMessage,
    injectedJavaScriptBeforeContentLoaded,
    ...restProps
  } = props;

  const computedSource = url ? { uri: url } : source;

  const internalConsoleBridge = `
    (function() {
      const originalConsoleLog = console.log;
      const originalConsoleError = console.error;
      const originalConsoleWarn = console.warn;
      console.log = function(...args) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'console', level: 'log', message: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') }));
        originalConsoleLog.apply(console, args);
      };
      console.error = function(...args) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'console', level: 'error', message: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') }));
        originalConsoleError.apply(console, args);
      };
      console.warn = function(...args) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'console', level: 'warn', message: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') }));
        originalConsoleWarn.apply(console, args);
      };
    })();
    true;
  `;

  const combinedInjectedScript = injectedJavaScriptBeforeContentLoaded
    ? `${internalConsoleBridge}\n${injectedJavaScriptBeforeContentLoaded}`
    : internalConsoleBridge;

  return React.createElement(WebView, {
    ref: webViewRef,
    source: computedSource,
    onLoad: (event: any) => {
      onLoad?.(event);
      onPageLoaded?.(event.nativeEvent.url);
    },
    onLoadStart: (event: any) => {
      onLoadStart?.(event);
      onLoadingStateChange?.(true, event.nativeEvent.url);
    },
    onLoadEnd: (event: any) => {
      onLoadEnd?.(event);
      onLoadingStateChange?.(false, event.nativeEvent.url);
    },
    onMessage: (event: any) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data && data.requestId && pendingRequests.current.has(data.requestId)) {
          const req = pendingRequests.current.get(data.requestId);
          pendingRequests.current.delete(data.requestId);
          clearTimeout(req?.timer);
          if (data.type === 'evalResult') {
            try {
              const parsedResult = JSON.parse(data.resultJson);
              req?.resolve(parsedResult);
            } catch (parseErr) {
              req?.reject(new Error('Failed to parse eval result JSON'));
            }
          } else if (data.type === 'evalError') {
            req?.reject(new Error(data.error || 'JavaScript evaluation failed'));
          }
        } else if (data && data.type === 'console' && onConsoleMessage) {
          onConsoleMessage(data.message, data.level || 'info');
        }
      } catch (err) {
        // ignore non-JSON bridge messages
      }

      if (onMessage) {
        try {
          onMessage(event);
        } catch (callbackErr) {
          console.error('Error in user onMessage callback:', callbackErr);
        }
      }
    },
    injectedJavaScriptBeforeContentLoaded: combinedInjectedScript,
    ...restProps
  });
});

ThrothBrowserView.displayName = 'ThrothBrowserView';
