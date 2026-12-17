// Player themes. Keys match PlayerCard's old `C` object so a theme can replace it.
// accentText = accent used for small text/icons (needs contrast on bg).
// waveFrom/waveTo = played-bar gradient. bgMode: solid | gradient | artwork.
export const THEMES = {
  midnight: {
    id: "midnight", name: "Midnight Obsidian", isDark: true, bgMode: "solid",
    bg: "#000000", ink: "#F4F6FF", muted: "#8A93A8", line: "#1A1F2B", chip: "#10141C",
    accent: "#2F7BFF", accentText: "#5C9CFF", bar: "#2A3040",
    accent2: "#2F7BFF", waveFrom: "#2F7BFF", waveTo: "#5CC8FF",
    glow: 1, overlay: "rgba(0,0,0,0)", statusBar: "light",
  },
  arctic: {
    id: "arctic", name: "Arctic White", isDark: false, bgMode: "solid",
    bg: "#F6F9FB", ink: "#14212B", muted: "#6A7F8C", line: "#DCE6EC", chip: "#E8F0F4",
    accent: "#00B8D4", accentText: "#00899E", bar: "#CBD9E0",
    accent2: "#00B8D4", waveFrom: "#00B8D4", waveTo: "#00B8D4",
    glow: 0, overlay: "rgba(255,255,255,0)", statusBar: "dark",
  },
  crimson: {
    id: "crimson", name: "Crimson Pulse", isDark: true, bgMode: "gradient",
    bg: "#17171A", ink: "#F2F2F4", muted: "#9A9AA3", line: "#2A2A30", chip: "#222228",
    accent: "#E0203F", accentText: "#FF4D6A", bar: "#3A3A42",
    accent2: "#E0203F", waveFrom: "#E0203F", waveTo: "#E0203F",
    glow: 0.5, overlay: "rgba(0,0,0,0)", statusBar: "light",
  },
  aurora: {
    id: "aurora", name: "Aurora", isDark: true, bgMode: "gradient",
    bg: "#101525", ink: "#F4F5FF", muted: "#929CB8", line: "#1E2640", chip: "#1A2138",
    accent: "#9B7BFF", accentText: "#B7A0FF", bar: "#2B3556",
    accent2: "#35D6C5", waveFrom: "#9B7BFF", waveTo: "#35D6C5",
    glow: 1, overlay: "rgba(0,0,0,0)", statusBar: "light",
  },
  ambient: {
    id: "ambient", name: "Artwork Ambient", isDark: true, bgMode: "artwork",
    // Base values; accent/waveform/bg are overridden per song from the artwork.
    bg: "#0B0D14", ink: "#F4F5FF", muted: "#A3A9BD", line: "rgba(255,255,255,0.12)", chip: "rgba(255,255,255,0.10)",
    accent: "#9B7BFF", accentText: "#C2B0FF", bar: "rgba(255,255,255,0.22)",
    accent2: "#35D6C5", waveFrom: "#9B7BFF", waveTo: "#35D6C5",
    glow: 1, overlay: "rgba(5,7,14,0.55)", statusBar: "light",
  },
  frosted: {
    id: "frosted", name: "Frosted Card", isDark: true, bgMode: "artwork",
    bg: "#1A0B0E", ink: "#FFFFFF", muted: "#EBD3D3", line: "rgba(255,255,255,0.18)", chip: "rgba(255,255,255,0.16)",
    accent: "#FF4D6D", accentText: "#FFB3C1", bar: "rgba(255,255,255,0.30)",
    accent2: "#FF8A5C", waveFrom: "#FF4D6D", waveTo: "#FF8A5C",
    glow: 1, overlay: "rgba(0,0,0,0)", statusBar: "light",
  },
  bone: {
    id: "bone", name: "Bone Signal", isDark: false, bgMode: "solid",
    // Your current player look, unchanged.
    bg: "#F2EFE8", ink: "#16140F", muted: "#6B665C", line: "#D9D4C7", chip: "#E6E1D6",
    accent: "#E8472B", accentText: "#B8341A", bar: "#CFC9BB",
    accent2: "#E8472B", waveFrom: "#E8472B", waveTo: "#E8472B",
    glow: 0, overlay: "rgba(0,0,0,0)", statusBar: "dark",
  },
};

export const THEME_ORDER = ["midnight", "arctic", "crimson", "aurora", "ambient", "frosted", "bone"];
export const DEFAULT_THEME_ID = "bone";
