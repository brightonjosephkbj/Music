import { togglePlayback } from "../services/playbackBridge";
import { subscribeDiscTop } from "../services/playerDock";
import React, { useRef, useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Easing, Image, Platform, Keyboard } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { VideoView } from "expo-video";
import { StartIoBannerAd } from "react-native-start-io-sdk";
import { useDownloads } from "../context/DownloadsContext";
import { resumeAIPlaylists } from "../services/aiPlaylist";
import useAppResume from "../hooks/useAppResume";
import { subscribeScrollY } from "../utils/shellScroll";
import { TAB_ROW_HEIGHT, TAB_BOTTOM_MIN } from "./MainTabs";

// Docked bottom nav (5 tabs) + mini player that collapses to a shining disc
// while the user scrolls down and returns when they scroll up.
//   State A: docked nav, mini bar / disc above it.
//   State B (playerExpanded): only a small collapse pill; App.js renders the player.

const NAV_ITEMS = [
  { key: "home", label: "Home", icon: "home-outline", iconActive: "home" },
  { key: "library", label: "Library", icon: "albums-outline", iconActive: "albums" },
  { key: "tv", label: "TV", icon: "tv-outline", iconActive: "tv" },
  { key: "search", label: "Search", icon: "search-outline", iconActive: "search" },
  { key: "downloads", label: "Downloads", icon: "download-outline", iconActive: "download" },
];

const ACCENT = "#FF7A3D";
const SURFACE = "#171412";
const SURFACE_2 = "#24211E";
const MUTED = "#A8A196";
const TEXT = "#F2EDE4";
const NAV_ROW_H = 56;
const NAV_BOTTOM_PAD = Platform.OS === "android" ? 48 : 22; // clears the system buttons
export const NAV_HEIGHT = NAV_ROW_H + NAV_BOTTOM_PAD;
const MINI_H = 60;
const DISC = 56;

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);

function SpringTouchable({ children, style, ...props }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => {
    Animated.spring(scale, { toValue: 0.93, speed: 30, bounciness: 4, useNativeDriver: true }).start();
  };
  const pressOut = () => {
    Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 7, useNativeDriver: true }).start();
  };
  return (
    <AnimatedTouchableOpacity
      {...props}
      style={[style, { transform: [{ scale }] }]}
      onPressIn={pressIn}
      onPressOut={pressOut}
    >
      {children}
    </AnimatedTouchableOpacity>
  );
}

// Swipe left/right to change tabs. Set to false to turn it off.
const SWIPE_NAV_ENABLED = true;

export default function AppShell({
  children,
  overlay,
  activeNav,
  screenKey,
  onNavPress,
  nowPlaying,
  engine,
  playerExpanded,
  onExpandPress,
  onCollapsePress,
  onSkipNext,
  onSkipPrev,
}) {
  const { hasActiveDownloads } = useDownloads();
  const insets = useSafeAreaInsets();
  const navBottomPad = Math.max(insets.bottom, 16) + 4;
  const navHeight = NAV_ROW_H + navBottomPad;
  // The tab bar is now always visible (even on Settings / AI / Inbox pages).
  const tabBarHeight = TAB_ROW_HEIGHT + Math.max(insets.bottom, TAB_BOTTOM_MIN);
  const [kbVisible, setKbVisible] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener("keyboardDidShow", () => setKbVisible(true));
    const b = Keyboard.addListener("keyboardDidHide", () => setKbVisible(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  const miniBottom = tabBarHeight + 6;

  // Selected-tab entrance animation
  const tabIconScale = useRef(new Animated.Value(1)).current;
  const tabLabelOpacity = useRef(new Animated.Value(1)).current;
  const tabLabelRise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    tabIconScale.setValue(0.82);
    tabLabelOpacity.setValue(0);
    tabLabelRise.setValue(4);
    const entrance = Animated.parallel([
      Animated.spring(tabIconScale, { toValue: 1, stiffness: 300, damping: 19, mass: 0.7, useNativeDriver: true }),
      Animated.timing(tabLabelOpacity, { toValue: 1, duration: 170, useNativeDriver: true }),
      Animated.timing(tabLabelRise, { toValue: 0, duration: 190, useNativeDriver: true }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [activeNav, tabIconScale, tabLabelOpacity, tabLabelRise]);

  // Screen transition
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenTranslateX = useRef(new Animated.Value(0)).current;
  const previousScreenKey = useRef(screenKey);
  const swipeDir = useRef(0);

  // Old JS screen transition disabled — React Navigation handles tab animation now.
  // useEffect(() => {
  //   if (previousScreenKey.current === screenKey) return;
  //   previousScreenKey.current = screenKey;
  //   screenOpacity.setValue(swipeDir.current ? 0.35 : 0);
  //   const fast = swipeDir.current !== 0;
  //   screenTranslateX.setValue(fast ? swipeDir.current * 40 : 14);
  //   swipeDir.current = 0;
  //   const transition = Animated.parallel([
  //     Animated.timing(screenOpacity, { toValue: 1, duration: fast ? 130 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
  //     Animated.timing(screenTranslateX, { toValue: 0, duration: fast ? 170 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
  //   ]);
  //   transition.start();
  //   return () => transition.stop();
  // }, [screenKey, screenOpacity, screenTranslateX]);

  // Swipe to change tabs, following the bottom-nav order
  const swipeGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-15, 15]) // must move sideways first...
    .failOffsetY([-20, 20])   // ...otherwise it is a vertical scroll and we back off
    .onEnd((e) => {
      if (!SWIPE_NAV_ENABLED) return;
      const fastFlick = Math.abs(e.translationX) >= 50 && Math.abs(e.velocityX) >= 250;
      const longDrag = Math.abs(e.translationX) >= 140;
      if (!fastFlick && !longDrag) return;
      const i = NAV_ITEMS.findIndex((it) => it.key === activeNav);
      if (i < 0) return; // not on a main tab (e.g. a drawer screen)
      const next = e.translationX < 0 ? i + 1 : i - 1;
      if (next < 0 || next >= NAV_ITEMS.length) return; // stop at the ends
      swipeDir.current = e.translationX < 0 ? 1 : -1;
      onNavPress && onNavPress(NAV_ITEMS[next].key);
    });

  // Flickering dot while any download is active
  const dotOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    resumeAIPlaylists().catch(() => {});
  }, []);
  useAppResume(() => {
    resumeAIPlaylists().catch(() => {});
  }, 15000);

  useEffect(() => {
    let loop;
    if (hasActiveDownloads) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(dotOpacity, { toValue: 0.2, duration: 500, useNativeDriver: true }),
          Animated.timing(dotOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        ])
      );
      loop.start();
    } else {
      dotOpacity.setValue(1);
    }
    return () => loop && loop.stop();
  }, [hasActiveDownloads]);

  // Disc spin (keeps its angle when paused)
  const discRotation = useRef(new Animated.Value(0)).current;
  const spinLoop = useRef(null);
  const isVideo = nowPlaying?.type === "video";
  const isPlaying = !!engine?.isPlaying;

  useEffect(() => {
    if (nowPlaying && !isVideo && isPlaying) {
      spinLoop.current = Animated.loop(
        Animated.timing(discRotation, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true })
      );
      spinLoop.current.start();
    } else {
      spinLoop.current && spinLoop.current.stop();
    }
    return () => spinLoop.current && spinLoop.current.stop();
  }, [nowPlaying, isVideo, isPlaying]);

  const spinDeg = discRotation.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  // Disc: double tap = pause/play, single tap (after 250 ms) = open the player.
  const discTapTimer = useRef(null);
  const onDiscPress = () => {
    if (discTapTimer.current) {
      clearTimeout(discTapTimer.current);
      discTapTimer.current = null;
      togglePlayback();
      return;
    }
    discTapTimer.current = setTimeout(() => {
      discTapTimer.current = null;
      onExpandPress();
    }, 250);
  };

  // Mini player: bar <-> disc, driven by scroll direction
  const [collapsedScroll, setCollapsed] = useState(false);
  const [discTop, setDiscTopOn] = useState(false);
  useEffect(() => subscribeDiscTop(setDiscTopOn), []);
  const collapsed = collapsedScroll || discTop;
  const collapse = useRef(new Animated.Value(0)).current;
  const lastY = useRef(0);

  useEffect(() => {
    return subscribeScrollY((y) => {
      if (y <= 0) {
        lastY.current = 0;
        setCollapsed(false);
        return;
      }
      const dy = y - lastY.current;
      if (dy > 10) {
        lastY.current = y;
        setCollapsed(true);
      } else if (dy < -10) {
        lastY.current = y;
        setCollapsed(false);
      }
    });
  }, []);

  useEffect(() => {
    lastY.current = 0;
    setCollapsed(false);
  }, [screenKey]);

  useEffect(() => {
    const a = Animated.spring(collapse, {
      toValue: collapsed ? 1 : 0,
      stiffness: 260,
      damping: 22,
      mass: 0.8,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [collapsed, collapse]);

  const barOpacity = collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const barTranslate = collapse.interpolate({ inputRange: [0, 1], outputRange: [0, 18] });
  const barScale = collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] });
  const discScale = collapse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  const title = nowPlaying?.title || nowPlaying?.name || "Now playing";
  const artist = nowPlaying?.artist || nowPlaying?.channel || "";

  const renderBarArt = () => {
    if (isVideo) {
      return engine?.videoPlayer && !collapsed ? (
        <VideoView player={engine.videoPlayer} style={styles.miniVideo} contentFit="cover" nativeControls={false} />
      ) : (
        <View style={[styles.miniVideo, styles.miniArtEmpty]} />
      );
    }
    return nowPlaying?.artwork ? (
      <Image source={{ uri: nowPlaying.artwork }} style={styles.miniArt} resizeMode="cover" />
    ) : (
      <View style={[styles.miniArt, styles.miniArtEmpty]}>
        <Ionicons name="musical-notes" size={20} color={MUTED} />
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.screenArea}>
        {children}
      </View>

      {/* Pages like Settings / AI / Inbox sit on top of the content, ABOVE the tab bar */}
      {overlay ? (
        <View
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: kbVisible ? 0 : tabBarHeight, backgroundColor: "#000" }}
        >
          {overlay}
        </View>
      ) : null}

      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0.65)", "rgba(0,0,0,0)"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top + 14 }}
      />

      {playerExpanded ? (
        <View style={[styles.collapseRow, { bottom: Math.max(insets.bottom, 16) + 16 }]} pointerEvents="box-none">
          <SpringTouchable
            style={styles.navMiniPill}
            onPress={onCollapsePress}
            accessibilityLabel="Collapse player"
          >
            <Ionicons name="chevron-down" size={22} color={TEXT} />
          </SpringTouchable>
        </View>
      ) : (
        <>
          {!overlay && !kbVisible && !discTop && (
            <View
              style={{ position: "absolute", left: 0, right: 0, bottom: nowPlaying ? miniBottom + MINI_H + 6 : miniBottom, alignItems: "center" }}
              pointerEvents="box-none"
            >
              <StartIoBannerAd />
            </View>
          )}

          {nowPlaying && (
            <View style={[styles.miniLayer, discTop ? { top: 0, bottom: 0, left: 0, right: 0 } : { bottom: miniBottom }]} pointerEvents="box-none">
              {/* Full mini bar */}
              <Animated.View
                pointerEvents={collapsed ? "none" : "auto"}
                style={[
                  styles.miniBar,
                  { opacity: barOpacity, transform: [{ translateY: barTranslate }, { scale: barScale }] },
                ]}
              >
                <SpringTouchable style={styles.miniMain} onPress={onExpandPress} accessibilityLabel="Open player">
                  {renderBarArt()}
                  <View style={styles.miniText}>
                    <Text numberOfLines={1} style={styles.miniTitle}>{title}</Text>
                    {!!artist && <Text numberOfLines={1} style={styles.miniSub}>{artist}</Text>}
                  </View>
                </SpringTouchable>
                <SpringTouchable
                  style={styles.miniBtn}
                  onPress={() => onSkipPrev && onSkipPrev()}
                  accessibilityLabel="Previous"
                >
                  <Ionicons name="play-skip-back" size={20} color={TEXT} />
                </SpringTouchable>
                <SpringTouchable
                  style={[styles.miniBtn, styles.miniPlay]}
                  onPress={() => engine?.toggle && engine.toggle()}
                  accessibilityLabel={isPlaying ? "Pause" : "Play"}
                >
                  <Ionicons name={isPlaying ? "pause" : "play"} size={20} color="#121110" />
                </SpringTouchable>
                <SpringTouchable
                  style={styles.miniBtn}
                  onPress={() => onSkipNext && onSkipNext()}
                  accessibilityLabel="Next"
                >
                  <Ionicons name="play-skip-forward" size={20} color={TEXT} />
                </SpringTouchable>
              </Animated.View>

              {/* Shining disc */}
              <Animated.View
                pointerEvents={collapsed ? "auto" : "none"}
                style={[discTop ? [styles.discDockTop, { top: insets.top + 18 }] : styles.discDock, { opacity: collapse, transform: [{ scale: discScale }] }]}
              >
                {isVideo ? (
                  <SpringTouchable onPress={onExpandPress} accessibilityLabel="Open player">
                    {engine?.videoPlayer && collapsed ? (
                      <VideoView player={engine.videoPlayer} style={styles.videoBox} contentFit="cover" nativeControls={false} />
                    ) : (
                      <View style={[styles.videoBox, styles.miniArtEmpty]} />
                    )}
                  </SpringTouchable>
                ) : (
                  <SpringTouchable onPress={onDiscPress} style={styles.discWrap} accessibilityLabel="Open player">
                    <Animated.View
                      style={[styles.disc, isPlaying && styles.discPlaying, { transform: [{ rotate: spinDeg }] }]}
                    >
                      {!!nowPlaying.artwork && (
                        <Image
                          source={{ uri: nowPlaying.artwork }}
                          style={styles.discArt}
                          resizeMode="cover"
                          onError={(e) => console.warn("[disc artwork] failed to load:", nowPlaying.artwork, e.nativeEvent?.error)}
                        />
                      )}
                      <View style={styles.discHole} />
                    </Animated.View>
                    <LinearGradient
                      pointerEvents="none"
                      colors={["rgba(255,255,255,0.40)", "rgba(255,255,255,0)"]}
                      start={{ x: 0.1, y: 0 }}
                      end={{ x: 0.75, y: 0.75 }}
                      style={styles.discGloss}
                    />
                  </SpringTouchable>
                )}
              </Animated.View>
            </View>
          )}

          {/* Custom nav removed — React Navigation tab bar is now used */}
          {false && (
          <View style={[styles.navDock, { height: navHeight, paddingBottom: navBottomPad }]}>
            {NAV_ITEMS.map((item) => {
              const active = item.key === activeNav;
              const showDot = item.key === "downloads" && hasActiveDownloads;
              return (
                <SpringTouchable
                  key={item.key}
                  style={styles.navItem}
                  onPress={() => onNavPress && onNavPress(item.key)}
                  accessibilityLabel={item.label}
                >
                  <View style={[styles.navItemInner, active && styles.navItemInnerActive]}>
                    <View>
                      <Animated.View style={{ transform: [{ scale: active ? tabIconScale : 1 }] }}>
                        <Ionicons
                          name={active ? item.iconActive : item.icon}
                          size={22}
                          color={active ? ACCENT : MUTED}
                        />
                      </Animated.View>
                      {showDot && (
                        <Animated.View
                          style={[styles.downloadDot, { opacity: dotOpacity, position: "absolute", top: -2, right: -4 }]}
                        />
                      )}
                    </View>
                    {active && (
                      <Animated.Text
                        numberOfLines={1}
                        style={[
                          styles.navItemText,
                          { opacity: tabLabelOpacity, transform: [{ translateY: tabLabelRise }] },
                        ]}
                      >
                        {item.label}
                      </Animated.Text>
                    )}
                  </View>
                </SpringTouchable>
              );
            })}
          </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  // Ends 20px inside the nav so the nav's rounded top corners reveal content, not black.
  screenArea: { flex: 1, paddingBottom: 0 },

  navDock: {
    position: "absolute", left: 0, right: 0, bottom: 0, height: NAV_HEIGHT,
    flexDirection: "row", alignItems: "center", justifyContent: "space-around",
    backgroundColor: SURFACE, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderTopWidth: 1, borderColor: SURFACE_2,
    paddingTop: 6, paddingBottom: NAV_BOTTOM_PAD, paddingHorizontal: 6,
    elevation: 12,
  },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center" },
  navItemInner: {
    minWidth: 64, height: 48, paddingHorizontal: 12, borderRadius: 24, overflow: "hidden",
    alignItems: "center", justifyContent: "center",
  },
  navItemInnerActive: { backgroundColor: "rgba(255,122,61,0.22)" },
  navItemText: { color: ACCENT, fontSize: 11, fontWeight: "600", marginTop: 2 },
  downloadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: ACCENT },

  miniLayer: {
    position: "absolute", left: 0, right: 0, bottom: NAV_HEIGHT + 8, height: MINI_H,
  },
  miniBar: {
    position: "absolute", left: 12, right: 12, bottom: 0, height: MINI_H,
    flexDirection: "row", alignItems: "center", paddingHorizontal: 8,
    backgroundColor: SURFACE_2, borderRadius: 14, overflow: "hidden", elevation: 6,
  },
  miniMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center" },
  miniArt: { width: 44, height: 44, borderRadius: 8, backgroundColor: "#111" },
  miniVideo: { width: 60, height: 40, borderRadius: 8, backgroundColor: "#111", overflow: "hidden" },
  miniArtEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: SURFACE },
  miniText: { flex: 1, minWidth: 0, marginLeft: 10 },
  miniTitle: { color: TEXT, fontSize: 14, fontWeight: "600" },
  miniSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  miniBtn: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  miniPlay: { width: 40, height: 40, borderRadius: 20, backgroundColor: ACCENT, marginHorizontal: 2 },

  discDock: { position: "absolute", right: 16, bottom: 2, elevation: 8 },
  discDockTop: { position: "absolute", right: 16, elevation: 8 },
  discWrap: { width: DISC, height: DISC },
  disc: {
    width: DISC, height: DISC, borderRadius: DISC / 2, backgroundColor: "#111",
    borderWidth: 2, borderColor: "rgba(255,255,255,0.3)", overflow: "hidden",
    justifyContent: "center", alignItems: "center",
  },
  discPlaying: { borderColor: ACCENT },
  discArt: { width: "100%", height: "100%", borderRadius: DISC / 2, position: "absolute", top: 0, left: 0 },
  discHole: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#000", borderWidth: 1, borderColor: "rgba(255,255,255,0.4)" },
  discGloss: { position: "absolute", top: 0, left: 0, width: DISC, height: DISC, borderRadius: DISC / 2 },
  videoBox: {
    width: 72, height: 48, borderRadius: 10, backgroundColor: "#111",
    borderWidth: 2, borderColor: "rgba(255,255,255,0.3)", overflow: "hidden",
  },

  collapseRow: { position: "absolute", left: 20, bottom: Platform.OS === "android" ? 64 : 24 },
  navMiniPill: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(20,20,25,0.7)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", justifyContent: "center", alignItems: "center",
  },
});
