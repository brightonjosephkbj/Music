import { requireNativeViewManager, requireNativeModule } from 'expo-modules-core';
import React from 'react';
import { SyntheticEvent } from 'react-native';

const ThrothMedia = requireNativeModule('ThrothMedia');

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

export async function searchMoviesThroth(query: string): Promise<ThrothMovie[]> {
  return parseNativeResult(await ThrothMedia.movieSearch(query));
}

export async function extractMovieThroth(movieUrl: string): Promise<any> {
  return parseNativeResult(await ThrothMedia.movieExtract(movieUrl));
}

// Cefrium Browser Integration & DevTools Bridge
const NativeCefriumView = requireNativeViewManager('ThrothCefrium');

export interface CefriumBrowserProps {
  url?: string;
  style?: any;
  onPageLoaded?: (event: SyntheticEvent<{ url: string }>) => void;
  onLoadingStateChange?: (event: SyntheticEvent<{ loading: boolean; url: string }>) => void;
  onConsoleMessage?: (event: SyntheticEvent<{ message: string; level: string }>) => void;
}

export class CefriumBrowserController {
  private viewRef: React.RefObject<any>;

  constructor(viewRef: React.RefObject<any>) {
    this.viewRef = viewRef;
  }

  async loadUrl(url: string): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.loadUrl === 'function') {
      await this.viewRef.current.loadUrl(url);
    }
  }

  async goBack(): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.goBack === 'function') {
      await this.viewRef.current.goBack();
    }
  }

  async goForward(): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.goForward === 'function') {
      await this.viewRef.current.goForward();
    }
  }

  async reload(): Promise<void> {
    if (this.viewRef.current && typeof this.viewRef.current.reload === 'function') {
      await this.viewRef.current.reload();
    }
  }

  async evaluateJavaScript(script: string): Promise<string> {
    if (!this.viewRef.current || typeof this.viewRef.current.evaluateJavaScript !== 'function') return '';
    return await this.viewRef.current.evaluateJavaScript(script);
  }

  async callDevToolsMethod(method: string, params?: Record<string, any>): Promise<any> {
    if (!this.viewRef.current || typeof this.viewRef.current.callDevToolsMethod !== 'function') return null;
    return await this.viewRef.current.callDevToolsMethod(method, params || {});
  }
}

export { NativeCefriumView as CefriumBrowserView };

/**
 * Example usage:
 *
 * import React, { useRef } from 'react';
 * import { View, Button, StyleSheet } from 'expo';
 * import { CefriumBrowserView, CefriumBrowserController } from './modules/throth-media';
 *
 * export function App() {
 *   const browserRef = useRef<any>(null);
 *   const browser = new CefriumBrowserController(browserRef);
 *
 *   return (
 *     <View style={{ flex: 1 }}>
 *       <CefriumBrowserView
 *         ref={browserRef}
 *         url="https://example.com"
 *         style={{ flex: 1 }}
 *         onPageLoaded={(e) => console.log('Loaded:', e.nativeEvent.url)}
 *       />
 *       <Button title="Reload" onPress={() => browser.reload()} />
 *     </View>
 *   );
 * }
 */
