import { friendlyError } from "../utils/friendlyError";
import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { streamChatMessage, generateChatPlaylist } from "../services/aiChat";
import MessageContent from "../components/MessageContent";
import useJoyVoice from "../hooks/useJoyVoice";
import { runJoyIntent, CMD_RE } from "../services/joyActions";
import { theme } from "../theme";

const C = theme.colors;
const BORDER = "rgba(255,255,255,0.10)";
const ACCENT_SOFT = "rgba(217,119,87,0.16)";

const SUGGESTIONS = [
  { icon: "musical-notes-outline", label: "Chill Afrobeats mix", text: "Make me a chill Afrobeats playlist", mode: "playlist" },
  { icon: "flash-outline", label: "Upbeat workout songs", text: "Build a high-energy workout playlist", mode: "playlist" },
  { icon: "book-outline", label: "Focus & study", text: "Make a calm playlist for studying", mode: "playlist" },
  { icon: "chatbubble-ellipses-outline", label: "What should I play?", text: "What should I listen to right now?", mode: "chat" },
];

let idCounter = 0;
const nextId = () => `msg_${Date.now()}_${idCounter++}`;

export default function AIChatScreen({ onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState("chat");
  const listRef = useRef(null);

  const sendRef = useRef(null);
  const voice = useJoyVoice({ onCommand: (t) => { sendRef.current && sendRef.current(t); } });
  const voiceRef = useRef(null);
  voiceRef.current = voice;
  useEffect(() => { if (!sending) voice.resumeMusic(); }, [sending]);

  const scrollEnd = () => requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));

  const sendPlaylistRequest = useCallback(async (text) => {
    const statusId = nextId();
    setMessages((prev) => [...prev, { id: statusId, role: "thinking", content: "Building your playlist..." }]);
    try {
      const playlist = await generateChatPlaylist(text);
      setMessages((prev) => prev.map((m) => m.id === statusId
        ? { id: statusId, role: "playlistResult", content: `Your playlist "${playlist.name}" has been created!`, art: playlist.art || null }
        : m));
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== statusId));
      setError(friendlyError(err, "Couldn't create that playlist"));
    } finally {
      setSending(false);
      scrollEnd();
    }
  }, []);

  const send = useCallback(async (override) => {
    const fromVoice = typeof override === "string";
    const text = (fromVoice ? override : input).trim();
    if (!text || sending) return;

    const userMsg = { id: nextId(), role: "user", content: fromVoice ? "\uD83C\uDFA4 " + text : text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setError(null);
    setSending(true);

    if (mode !== "playlist" && (fromVoice || CMD_RE.test(text))) {
      try {
        const reply = await runJoyIntent(text, {
          cancelResume: () => voiceRef.current && voiceRef.current.cancelResume(),
        });
        if (reply) {
          setMessages((prev) => [...prev, { id: nextId(), role: "assistant", content: reply }]);
          setSending(false);
          scrollEnd();
          return;
        }
      } catch {}
    }

    if (mode === "playlist") {
      sendPlaylistRequest(text);
      return;
    }

    const thinkingId = nextId();
    const replyId = nextId();
    let thinkingStarted = false;
    let replyStarted = false;

    try {
      await streamChatMessage(text, {}, {
        onThinking: (chunk) => {
          if (!thinkingStarted) {
            thinkingStarted = true;
            setMessages((prev) => [...prev, { id: thinkingId, role: "thinking", content: "" }]);
          }
          setMessages((prev) => prev.map((m) => m.id === thinkingId ? { ...m, content: m.content + chunk } : m));
          scrollEnd();
        },
        onContent: (chunk) => {
          if (!replyStarted) {
            replyStarted = true;
            setMessages((prev) => [
              ...prev.filter((m) => m.id !== thinkingId),
              { id: replyId, role: "assistant", content: "" },
            ]);
          }
          setMessages((prev) => prev.map((m) => m.id === replyId ? { ...m, content: m.content + chunk } : m));
          scrollEnd();
        },
        onError: (msg) => {
          setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
          setError(msg || "Something went wrong");
        },
        onDone: () => { setSending(false); },
      });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      setError(friendlyError(err, "Something went wrong"));
      setSending(false);
    }
  }, [input, sending, mode, sendPlaylistRequest]);
  sendRef.current = send;

  const resetChat = useCallback(async () => {
    setMessages([]);
    setError(null);
    try {
      await sendChatMessage("", { reset: true });
    } catch {}
  }, []);

  const statusText = voice.listening
    ? (voice.phase === "command" ? "Listening..." : voice.phase === "processing" ? "Thinking..." : 'Say "Hi Joy"')
    : sending ? "Thinking..." : "Your music companion";

  const renderItem = ({ item }) => {
    if (item.role === "playlistResult") {
      return (
        <View style={[styles.bubbleRow, styles.rowAI]}>
          <View style={[styles.bubble, styles.bubblePlaylist]}>
            {item.art ? (
              <Image source={{ uri: item.art }} style={styles.playlistArt} />
            ) : (
              <View style={[styles.playlistArt, styles.playlistArtEmpty]}>
                <Ionicons name="musical-notes" size={22} color={C.secondaryText} />
              </View>
            )}
            <Text style={[styles.bubbleText, { flex: 1 }]}>{item.content}</Text>
          </View>
        </View>
      );
    }
    if (item.role === "thinking") {
      return (
        <View style={[styles.bubbleRow, styles.rowAI]}>
          <View style={[styles.bubble, styles.bubbleThinking]}>
            <Text style={styles.thinkingText}>{item.content || "Thinking..."}</Text>
          </View>
        </View>
      );
    }
    const isUser = item.role === "user";
    return (
      <View style={[styles.bubbleRow, isUser ? styles.rowUser : styles.rowAI]}>
        {!isUser && (
          <View style={styles.miniAvatar}>
            <Ionicons name="sparkles" size={12} color={C.accentCoral} />
          </View>
        )}
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
          <MessageContent text={item.content} textStyle={styles.bubbleText} />
        </View>
      </View>
    );
  };

  const empty = (
    <View style={styles.emptyWrap}>
      <View style={styles.bigAvatar}>
        <Ionicons name="sparkles" size={34} color={C.accentCoral} />
      </View>
      <Text style={styles.emptyTitle}>Hey, I'm Joy</Text>
      <Text style={styles.emptyText}>Ask me for a playlist, a song idea, or just chat about music.</Text>
      <View style={styles.chipWrap}>
        {SUGGESTIONS.map((s) => (
          <TouchableOpacity
            key={s.label}
            style={styles.chip}
            activeOpacity={0.8}
            onPress={() => { setMode(s.mode); setInput(s.text); }}
          >
            <Ionicons name={s.icon} size={15} color={C.accentCoral} />
            <Text style={styles.chipText}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={C.primaryText} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.headerAvatar}>
            <Ionicons name="sparkles" size={16} color={C.accentCoral} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Joy</Text>
            <Text style={[styles.headerSub, voice.listening && { color: C.accentCoral }]}>{statusText}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={resetChat} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel="New chat">
          <Ionicons name="refresh" size={20} color={C.secondaryText} />
        </TouchableOpacity>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={scrollEnd}
        ListEmptyComponent={empty}
      />

      {sending && (
        <View style={styles.typingRow}>
          <ActivityIndicator size="small" color={C.accentCoral} />
          <Text style={styles.typingText}>Joy is thinking...</Text>
        </View>
      )}

      {!!error && <Text style={styles.errorText}>{error}</Text>}

      {voice.listening && (
        <View style={styles.joyStrip}>
          <View style={styles.meterRow}>
            <Ionicons name="mic" size={12} color={C.secondaryText} />
            <View style={styles.meterTrack}>
              <View style={[styles.meterFill, {
                width: `${Math.max(0, Math.min(100, ((voice.db + 60) / 60) * 100))}%`,
                backgroundColor: voice.db > voice.threshold ? "#4ade80" : "#6b7280",
              }]} />
            </View>
            <Text style={styles.meterDb}>{Math.round(voice.db)} dB</Text>
          </View>
          <Text style={styles.joyStatus}>
            {voice.phase === "command" ? "Listening for your request..." : voice.phase === "processing" ? "Transcribing..." : voice.hearing ? "Hearing you..." : 'Say "Hi Joy"...'}
          </Text>
          {!!voice.heard && (
            <Text style={[styles.joyHeard, voice.heard.wake && { color: "#4ade80" }]}>You said: "{voice.heard.text}"</Text>
          )}
          {!!voice.note && <Text style={styles.joyNote}>{voice.note}</Text>}
        </View>
      )}

      <View style={styles.controlsRow}>
        <View style={styles.segment}>
          <TouchableOpacity style={[styles.segBtn, mode === "chat" && styles.segBtnOn]} onPress={() => setMode("chat")}>
            <Ionicons name="chatbubble-outline" size={13} color={mode === "chat" ? C.background : C.secondaryText} />
            <Text style={[styles.segText, mode === "chat" && styles.segTextOn]}>Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.segBtn, mode === "playlist" && styles.segBtnOn]} onPress={() => setMode("playlist")}>
            <Ionicons name="musical-notes-outline" size={13} color={mode === "playlist" ? C.background : C.secondaryText} />
            <Text style={[styles.segText, mode === "playlist" && styles.segTextOn]}>Playlist</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.voicePill, voice.listening && styles.voicePillOn, voice.phase === "command" && styles.voicePillHot]}
          onPress={voice.toggle}
        >
          <Ionicons name={voice.listening ? "mic" : "mic-off-outline"} size={13} color={voice.listening ? C.background : C.secondaryText} />
          <Text style={[styles.segText, voice.listening && styles.segTextOn]}>{voice.listening ? "Hi Joy: on" : "Hi Joy: off"}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={mode === "playlist" ? "Describe the playlist you want..." : "Message Joy..."}
          placeholderTextColor={C.secondaryText}
          multiline
          onSubmitEditing={send}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!input.trim() || sending) && styles.sendDisabled]}
          onPress={send}
          disabled={!input.trim() || sending}
          accessibilityLabel="Send"
        >
          <Ionicons name="arrow-up" size={20} color={C.background} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 56, paddingHorizontal: 20, paddingBottom: 14 },
  headerCenter: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: ACCENT_SOFT, borderWidth: 1, borderColor: C.accentCoral, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: C.primaryText, fontSize: theme.typography.sizes.lg, fontWeight: "700" },
  headerSub: { color: C.secondaryText, fontSize: theme.typography.sizes.xs, marginTop: 1 },

  listContent: { paddingHorizontal: 16, paddingBottom: 20, flexGrow: 1 },
  emptyWrap: { alignItems: "center", paddingTop: 48, paddingHorizontal: 20 },
  bigAvatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: ACCENT_SOFT, borderWidth: 1, borderColor: C.accentCoral, alignItems: "center", justifyContent: "center", shadowColor: C.accentCoral, shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 10 },
  emptyTitle: { color: C.primaryText, fontSize: theme.typography.sizes.xl, fontWeight: "700", marginTop: 18 },
  emptyText: { color: C.secondaryText, textAlign: "center", fontSize: theme.typography.sizes.sm, lineHeight: 19, marginTop: 6, maxWidth: 280 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 24 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: theme.radii.full, backgroundColor: C.cards, borderWidth: 1, borderColor: BORDER },
  chipText: { color: C.primaryText, fontSize: theme.typography.sizes.sm },

  bubbleRow: { marginBottom: 12, flexDirection: "row", alignItems: "flex-end" },
  rowUser: { justifyContent: "flex-end" },
  rowAI: { justifyContent: "flex-start" },
  miniAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: ACCENT_SOFT, alignItems: "center", justifyContent: "center", marginRight: 8, marginBottom: 2 },
  bubble: { maxWidth: "80%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleUser: { backgroundColor: C.accentCoral, borderBottomRightRadius: 4 },
  bubbleAI: { backgroundColor: C.cards, borderWidth: 1, borderColor: BORDER, borderBottomLeftRadius: 4 },
  bubbleThinking: { backgroundColor: "rgba(255,255,255,0.04)", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", borderBottomLeftRadius: 4, marginLeft: 32 },
  thinkingText: { color: C.secondaryText, fontSize: 13, fontStyle: "italic", lineHeight: 19 },
  bubbleText: { color: C.primaryText, fontSize: 14, lineHeight: 20 },
  bubblePlaylist: { backgroundColor: ACCENT_SOFT, borderWidth: 1, borderColor: C.accentCoral, borderBottomLeftRadius: 4, flexDirection: "row", alignItems: "center", gap: 10, marginLeft: 32 },
  playlistArt: { width: 46, height: 46, borderRadius: 8 },
  playlistArtEmpty: { backgroundColor: C.secondarySurface, alignItems: "center", justifyContent: "center" },

  typingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingBottom: 8 },
  typingText: { color: C.secondaryText, fontSize: 12 },
  errorText: { color: "#FF6B6B", fontSize: 12, paddingHorizontal: 20, paddingBottom: 8 },

  joyStrip: { marginHorizontal: 16, marginBottom: 8, padding: 10, borderRadius: 12, backgroundColor: C.cards, borderWidth: 1, borderColor: BORDER },
  meterRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  meterTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden" },
  meterFill: { height: 6, borderRadius: 3 },
  meterDb: { color: C.secondaryText, fontSize: 11, width: 52, textAlign: "right" },
  joyStatus: { color: C.primaryText, fontSize: 12, marginTop: 6 },
  joyHeard: { color: C.secondaryText, fontSize: 13, marginTop: 4 },
  joyNote: { color: "#f87171", fontSize: 12, marginTop: 4 },

  controlsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 8 },
  segment: { flexDirection: "row", backgroundColor: C.cards, borderRadius: theme.radii.full, padding: 3, borderWidth: 1, borderColor: BORDER },
  segBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: theme.radii.full },
  segBtnOn: { backgroundColor: C.accentCoral },
  segText: { color: C.secondaryText, fontSize: 12, fontWeight: "600" },
  segTextOn: { color: C.background },
  voicePill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: theme.radii.full, backgroundColor: C.cards, borderWidth: 1, borderColor: BORDER },
  voicePillOn: { backgroundColor: "#4ade80", borderColor: "#4ade80" },
  voicePillHot: { backgroundColor: "#f87171", borderColor: "#f87171" },

  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 16, paddingBottom: 100, paddingTop: 10 },
  input: { flex: 1, color: C.primaryText, fontSize: 14, backgroundColor: C.cards, borderWidth: 1, borderColor: BORDER, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, maxHeight: 100 },
  sendButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.accentCoral, alignItems: "center", justifyContent: "center" },
  sendDisabled: { opacity: 0.4 },
});
