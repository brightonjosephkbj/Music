import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { THEMES, THEME_ORDER, DEFAULT_THEME_ID } from "./themes";

const KEY = "b24_player_theme_v1";
const Ctx = createContext({
  theme: THEMES[DEFAULT_THEME_ID],
  themeId: DEFAULT_THEME_ID,
  setThemeId: () => {},
  themes: THEMES,
  order: THEME_ORDER,
});

export function ThemeProvider({ children }) {
  const [themeId, setId] = useState(DEFAULT_THEME_ID);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => { if (v && THEMES[v]) setId(v); })
      .catch(() => {});
  }, []);

  const setThemeId = useCallback((id) => {
    if (!THEMES[id]) return;
    setId(id);
    AsyncStorage.setItem(KEY, id).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ theme: THEMES[themeId], themeId, setThemeId, themes: THEMES, order: THEME_ORDER }),
    [themeId, setThemeId]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
