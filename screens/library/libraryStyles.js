import { StyleSheet, StatusBar } from "react-native";

const GLASS_BG = "rgba(255,255,255,0.08)";
const GLASS_BORDER = "rgba(255,255,255,0.15)";
const ACCENT_GREEN = "#39FF6A";
const ACCENT_GREEN_SOFT = "rgba(57,255,106,0.16)";
const ACCENT_GREEN_BORDER = "rgba(57,255,106,0.35)";
const PL_GLASS_BG = "rgba(255,255,255,0.04)";
const PL_GLASS_BORDER = "rgba(255,255,255,0.09)";
const PL_DARK_GRAY = "#2A2A2E";
const AS_AMBER = "#C89BFF";
const AS_NEON = "#00FF88";
const AS_GLASS_BG = "rgba(255,255,255,0.05)";
const AS_GLASS_BORDER = "rgba(255,255,255,0.09)";
const AS_ACTIVE_BG = "rgba(245,166,35,0.10)";
const AS_ACTIVE_BORDER = "rgba(245,166,35,0.35)";
const TOP_PAD = (StatusBar.currentHeight || 24) + 32;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#121212" },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingTop: TOP_PAD, paddingHorizontal: 20, paddingBottom: 14,
  },
  title: { color: "#fff", fontSize: 22, fontWeight: "700" },
  backButtonRow: { flexDirection: "row", alignItems: "center", flex: 1, marginRight: 12, gap: 6 },
  backGlyph: { color: "#fff", fontSize: 28, fontWeight: "700" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconButton: {
    paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: GLASS_BG,
    borderWidth: 1, borderColor: GLASS_BORDER, justifyContent: "center", alignItems: "center",
  },
  iconGlyph: { color: "#fff", fontSize: 13, fontWeight: "600" },

  tabRow: { paddingLeft: 20, marginBottom: 14, flexGrow: 0 },
  tab: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: GLASS_BG,
    borderWidth: 1, borderColor: GLASS_BORDER, marginRight: 10,
  },
  tabActive: { backgroundColor: "#FFFFFF" },
  tabText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  tabTextActive: { color: "#000000" },

  listContent: { paddingHorizontal: 20, paddingBottom: 150 },

  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  rowArt: { width: 48, height: 48, borderRadius: 4, backgroundColor: GLASS_BG, marginRight: 12 },
  rowTextWrap: { flex: 1, marginRight: 10 },
  rowTitle: { color: "#fff", fontWeight: "600", fontSize: 14 },
  rowArtist: { color: "#B3B3B3", fontSize: 12, marginTop: 2 },
  rowDuration: { color: "#B3B3B3", fontSize: 12 },

  createTile: {
    backgroundColor: GLASS_BG, borderWidth: 1, borderColor: GLASS_BORDER, borderRadius: 14,
    paddingVertical: 14, alignItems: "center", marginBottom: 16, width: "100%",
  },
  createTileText: { color: "#fff", fontWeight: "700" },

  folderRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: GLASS_BG, borderWidth: 1, borderColor: GLASS_BORDER, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10,
  },
  folderName: { color: "#fff", fontWeight: "600", fontSize: 14, flex: 1 },
  folderCount: { color: "#B3B3B3", fontSize: 12, marginRight: 12 },
  folderDelete: { color: "#FF6B6B", fontSize: 12, fontWeight: "600" },

  /* Playlist Grid Tiles Layout */
  tileColumnWrapper: {
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  playlistTile: {
    flex: 1,
    maxWidth: "48%",
  },
  playlistTileCoverWrap: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: GLASS_BG,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    marginBottom: 8,
  },
  playlistTileArt: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
  },
  playlistTileTitle: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
    marginBottom: 2,
  },
  playlistTileSub: {
    color: "#B3B3B3",
    fontSize: 12,
  },

  emptyText: { color: "#B3B3B3", textAlign: "center", marginTop: 30, lineHeight: 20 },

  /* Playlist detail restyle (plx) */
  plxHeader: { paddingTop: 6, paddingBottom: 14 },
  plxCoverWrap: {
    alignSelf: "center", width: 200, height: 200, borderRadius: 20, borderWidth: 1.5,
    marginBottom: 20, backgroundColor: "#000",
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 22, elevation: 18,
  },
  plxCover: { width: "100%", height: "100%", borderRadius: 18 },
  plxPlaceholder: { justifyContent: "center", alignItems: "center", backgroundColor: "rgba(255,255,255,0.06)" },
  plxTitleHero: { fontSize: 34, textShadowColor: "rgba(0,0,0,0.65)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 10 },
  plxTitle: { color: "#fff", fontSize: 30, fontWeight: "900", letterSpacing: 0.3 },
  plxSourceRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  plxDot: { width: 8, height: 8, borderRadius: 4, marginRight: 7 },
  plxSourceText: { color: "rgba(255,255,255,0.75)", fontSize: 13, fontWeight: "600" },
  plxMeta: { color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: "600", marginTop: 3 },
  plxActionRow: { flexDirection: "row", alignItems: "center", marginTop: 18, gap: 7 },
  plxRoundBtn: {
    width: 38, height: 38, borderRadius: 19, justifyContent: "center", alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.07)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)",
  },
  plxPlayBtn: {
    flex: 1, height: 44, borderRadius: 22, flexDirection: "row", justifyContent: "center",
    alignItems: "center", gap: 6, marginLeft: 3,
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 14, elevation: 10,
  },
  plxPlayText: { color: "#000", fontSize: 14, fontWeight: "800", letterSpacing: 1 },
  plxRow: { paddingHorizontal: 10, borderRadius: 16, marginBottom: 4, borderWidth: 1, borderColor: "transparent" },
  plxBar: { position: "absolute", left: 0, top: 12, bottom: 12, width: 3, borderRadius: 2 },
  plxMore: { padding: 6, marginLeft: 4 },

  /* Spotify Playlist Hero View */
  spotifyHeaderContainer: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 20,
  },
  spotifyCoverArtWrap: {
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  spotifyCoverArt: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: GLASS_BG,
  },
  spotifyArtPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  spotifyTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  spotifySourceRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  spotifyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#1ED760",
    marginRight: 6,
  },
  spotifySourceText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#B3B3B3",
  },
  spotifyMeta: {
    fontSize: 12,
    color: "#B3B3B3",
    marginTop: 4,
  },

  /* Action Controls Bar */
  spotifyActionBar: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 22,
    paddingHorizontal: 4,
  },
  spotifyLeftActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  spotifyRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  spotifyIconBtn: {
    padding: 6,
  },
  spotifyIconTxt: {
    color: "#FFFFFF",
    fontSize: 20,
  },

  /* Primary Action Play Button (Follow-style slot) */
  spotifyPlayBtn: {
    flexDirection: "row",
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 22,
    backgroundColor: "#1ED760",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  spotifyPlayIcon: {
    color: "#000000",
    fontSize: 14,
    fontWeight: "bold",
  },
  spotifyPlayText: {
    color: "#000000",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  /* Playlist Search Bar */
  playlistSearchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: GLASS_BG,
    borderWidth: 1, borderColor: GLASS_BORDER, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, marginBottom: 14, width: "100%",
  },
  playlistSearchIcon: { fontSize: 14, marginRight: 8 },
  playlistSearchInput: { flex: 1, color: "#fff", fontSize: 14 },

  /* Active Downloads */
  activeDownloadRow: {
    backgroundColor: GLASS_BG, borderWidth: 1, borderColor: GLASS_BORDER, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8,
  },
  activeDownloadTitle: { color: "#fff", fontSize: 13, fontWeight: "600", marginBottom: 6 },
  activeDownloadTrack: { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.2)" },
  activeDownloadFill: { height: 4, borderRadius: 2, backgroundColor: "#1ED760" },
  activeDownloadPct: { color: "#B3B3B3", fontSize: 10 },
  activeDownloadFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  activeDownloadActions: { flexDirection: "row", gap: 10 },
  activeDownloadBtn: { paddingVertical: 2, paddingHorizontal: 4 },
  activeDownloadBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },

  /* Modals */
  promptBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", alignItems: "center" },
  promptCard: {
    width: 280, backgroundColor: "#181818", borderRadius: 18, borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)", padding: 20,
  },
  promptTitle: { color: "#fff", fontSize: 16, fontWeight: "700", marginBottom: 14 },
  editPlaylistLabel: { color: "#B3B3B3", fontSize: 12, fontWeight: "600", marginBottom: 4 },
  promptInput: {
    borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8, color: "#fff", marginBottom: 14,
  },
  promptButtons: { flexDirection: "row", justifyContent: "flex-end", gap: 12 },
  promptButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  promptButtonPrimary: { backgroundColor: "#1ED760" },
  promptButtonText: { color: "#fff", fontWeight: "600" },

  pickerRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" },
  pickerRowText: { color: "#fff", fontSize: 15 },

  /* Playlist Tab Redesign v2 - Neon Green Glass */
  pl2NewPlaylistCard: {
    flexDirection: "row", alignItems: "center", backgroundColor: PL_GLASS_BG,
    borderWidth: 1, borderColor: PL_GLASS_BORDER, borderRadius: 20,
    paddingVertical: 14, paddingHorizontal: 16, marginBottom: 12, gap: 12,
  },
  pl2NewPlaylistIconWrap: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: ACCENT_GREEN,
    justifyContent: "center", alignItems: "center",
  },
  pl2NewPlaylistText: { flex: 1, color: "#fff", fontWeight: "700", fontSize: 14 },

  pl2AiCard: {
    backgroundColor: PL_GLASS_BG, borderWidth: 1, borderColor: PL_GLASS_BORDER,
    borderRadius: 22, padding: 14, marginBottom: 14, overflow: "hidden",
  },
  pl2AiGlow: {
    position: "absolute", right: -30, bottom: -30, width: 110, height: 110,
    borderRadius: 55, backgroundColor: ACCENT_GREEN, opacity: 0.18,
  },
  pl2AiRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  pl2AiIconWrap: {
    width: 42, height: 42, borderRadius: 16, backgroundColor: ACCENT_GREEN_SOFT,
    borderWidth: 1, borderColor: ACCENT_GREEN_BORDER, justifyContent: "center", alignItems: "center",
  },
  pl2AiTextWrap: { flex: 1 },
  pl2AiEyebrow: { color: ACCENT_GREEN, fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 2 },
  pl2AiTitle: { color: "#fff", fontSize: 13, fontWeight: "700" },
  pl2AiChevronBtn: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center", alignItems: "center",
  },

  pl2SearchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: PL_GLASS_BG,
    borderWidth: 1, borderColor: PL_GLASS_BORDER, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 9, marginBottom: 16, gap: 8,
  },
  pl2SearchInput: { flex: 1, color: "#fff", fontSize: 13 },

  pl2SectionRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12,
  },
  pl2SectionLabel: { color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  pl2SectionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: ACCENT_GREEN },

  pl2Tile: { flex: 1, maxWidth: "48%" },
  pl2TileCoverWrap: {
    width: "100%", aspectRatio: 1, borderRadius: 20, overflow: "hidden",
    backgroundColor: PL_DARK_GRAY, borderWidth: 1, borderColor: PL_GLASS_BORDER, marginBottom: 8,
  },
  pl2TileArt: { width: "100%", height: "100%" },
  pl2TilePlaceholder: { justifyContent: "center", alignItems: "center" },
  pl2TilePlayFab: {
    position: "absolute", right: 8, bottom: 8, width: 30, height: 30, borderRadius: 15,
    backgroundColor: ACCENT_GREEN, justifyContent: "center", alignItems: "center",
    shadowColor: ACCENT_GREEN, shadowOpacity: 0.5, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  pl2TileTitle: { color: "#fff", fontWeight: "700", fontSize: 13, marginBottom: 2 },
  pl2TileSub: { color: "rgba(255,255,255,0.5)", fontSize: 11 },

  /* All Songs Tab Redesign - Revolve Amber/Gold Glass */
  asHeroCard: {
    backgroundColor: AS_GLASS_BG, borderWidth: 1, borderColor: AS_GLASS_BORDER, borderRadius: 20,
    padding: 16, marginBottom: 18, overflow: "hidden",
  },
  asHeroGlow: {
    position: "absolute", right: -30, bottom: -30, width: 120, height: 120, borderRadius: 60,
    backgroundColor: AS_AMBER, opacity: 0.14,
  },
  asHeroTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  asHeroLeftRow: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1, marginRight: 10 },
  asHeroIconWrap: {
    width: 40, height: 40, borderRadius: 14, backgroundColor: "rgba(245,166,35,0.14)",
    borderWidth: 1, borderColor: "rgba(245,166,35,0.3)", justifyContent: "center", alignItems: "center",
  },
  asHeroTitle: { color: "#fff", fontWeight: "700", fontSize: 14 },
  asHeroSubtitle: { color: "rgba(255,255,255,0.5)", fontSize: 11, marginTop: 1 },
  asHeroBadge: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(0,255,136,0.1)",
    borderWidth: 1, borderColor: "rgba(0,255,136,0.25)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
  },
  asHeroBadgeDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: AS_NEON },
  asHeroBadgeText: { color: AS_NEON, fontSize: 10, fontWeight: "700" },
  asHeroBottomRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.07)",
  },
  asHeroStatsText: { color: "rgba(255,255,255,0.55)", fontSize: 11, lineHeight: 15 },
  asHeroRescanBtn: { backgroundColor: AS_AMBER, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  asHeroRescanText: { color: "#0A0A0A", fontWeight: "800", fontSize: 11, letterSpacing: 0.3 },

  asSectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  asSectionLabel: { color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  asSortRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  asSortText: { color: AS_AMBER, fontSize: 12, fontWeight: "600" },

  asRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: AS_GLASS_BG,
    borderWidth: 1, borderColor: AS_GLASS_BORDER, borderRadius: 16, padding: 10, marginBottom: 10,
  },
  asRowActive: { backgroundColor: AS_ACTIVE_BG, borderColor: AS_ACTIVE_BORDER },
  asRowArtWrap: { width: 48, height: 48, borderRadius: 12, overflow: "hidden", marginRight: 12 },
  asRowArtWrapActive: { borderWidth: 1, borderColor: "rgba(245,166,35,0.5)" },
  asRowArt: { width: "100%", height: "100%" },
  asRowArtPlaceholder: { backgroundColor: "#1C1C20", justifyContent: "center", alignItems: "center" },
  asRowEqOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 2,
  },
  asEqBar: { width: 3, borderRadius: 2, backgroundColor: AS_AMBER },
  asRowTextWrap: { flex: 1, marginRight: 8 },
  asRowTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  asRowTitle: { color: "#fff", fontWeight: "700", fontSize: 13.5, flexShrink: 1 },
  asNowBadge: {
    backgroundColor: "rgba(245,166,35,0.18)", borderWidth: 1, borderColor: "rgba(245,166,35,0.35)",
    borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1,
  },
  asNowBadgeText: { color: AS_AMBER, fontSize: 8.5, fontWeight: "800", letterSpacing: 0.5 },
  asRowArtist: { color: "rgba(255,255,255,0.5)", fontSize: 11.5, marginTop: 2 },
  asRowRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  asRowDuration: { color: "rgba(255,255,255,0.45)", fontSize: 11, fontWeight: "600" },
  asRowDurationActive: { color: AS_AMBER },
  asRowMoreBtn: { padding: 4 },

  /* Playlist detail: pill bar, checkboxes, find/edit UI */
  pillBarScroll: { width: "100%", marginTop: 18 },
  pillBarRow: { flexDirection: "row", gap: 8, paddingRight: 16 },
  iconButtonRound: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: GLASS_BG,
    borderWidth: 1, borderColor: GLASS_BORDER, justifyContent: "center", alignItems: "center",
  },
  spotifyMetaInline: { color: "#B3B3B3", fontSize: 12, fontWeight: "600" },
  pillChip: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7,
  },
  pillChipActive: { backgroundColor: "#1ED760", borderColor: "#1ED760" },
  pillChipText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  pillChipTextActive: { color: "#000" },
  findInPlaylistInput: {
    backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9,
    color: "#fff", fontSize: 14, marginTop: 12, width: "100%",
  },
  selectionBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "rgba(255,107,107,0.12)", borderWidth: 1, borderColor: "rgba(255,107,107,0.3)",
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginTop: 12, width: "100%",
  },
  selectionBarText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  selectionTrashBtn: {
    backgroundColor: "#FF6B6B", width: 30, height: 30, borderRadius: 15, justifyContent: "center", alignItems: "center",
  },
  editCheckbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: "rgba(255,255,255,0.4)",
    justifyContent: "center", alignItems: "center", marginRight: 12,
  },
  editCheckboxChecked: { backgroundColor: "#1ED760", borderColor: "#1ED760" },
  addSongRow: {
    flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  addSongRowDisabled: { opacity: 0.4 },
  addSongTitle: { color: "#fff", fontSize: 14, flex: 1 },
  addSongTitleDisabled: { color: "#B3B3B3" },

  choiceRow: {
    flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)",
  },
  choiceIconWrap: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center", alignItems: "center",
  },
  choiceTitle: { color: "#fff", fontWeight: "700", fontSize: 15 },
  choiceSub: { color: "#B3B3B3", fontSize: 12, marginTop: 2 },
  groupBadge: {
    position: "absolute", left: 8, top: 8, flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "#1ED760", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3,
  },
  groupBadgeText: { color: "#000", fontSize: 9, fontWeight: "800" },
  imagePickButton: {
    flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14,
  },
  imagePickPreview: { width: 40, height: 40, borderRadius: 8 },
  imagePickText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  addFriendsPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#1ED760", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22,
  },
  addFriendsPillText: { color: "#000", fontWeight: "800", fontSize: 13 },
});


const vtStyles = StyleSheet.create({
  cell: { width: "50%", padding: 5 },
  tile: { width: "100%", aspectRatio: 16 / 9, borderRadius: 14, overflow: "hidden", backgroundColor: "#15121d" },
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: "#1d1830" },
  play: { position: "absolute", top: 8, left: 8, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.45)" },
  badge: { position: "absolute", top: 8, right: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.6)" },
  badgeTxt: { color: "#fff", fontSize: 10, fontWeight: "700" },
  caption: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: "rgba(0,0,0,0.5)" },
  captionTxt: { color: "#fff", fontSize: 11, fontWeight: "600" },
});
