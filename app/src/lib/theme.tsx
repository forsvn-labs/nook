import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useRoute } from "./router";
import { useUIStore } from "./store";
import { showTabIcon } from "./tab-icon";
import { resolveTheme } from "@/themes";
import { variables, type BoardTheme } from "@/themes/contract";
import { readChoice, saveChoice, subscribeChoice } from "@/themes/preferences";

type Theme = "light" | "dark";

interface ThemeContextType {
  board: BoardTheme;
  boardId: string | null;
  choice?: string;
  choose: (id?: string) => void;
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem("theme");
    // 'nature' was retired in v2 — migrate to light.
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* localStorage may throw in restricted contexts */
  }
  // Brand default is cream paper. Dark is a toggle, not first impression.
  return "light";
}

function systemDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}
function subscribeSystem(notify: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { path } = useRoute();
  const current = useUIStore((state) => state.currentBoardId);
  const boardId = path === "/" ? current : null;
  const dark = useSyncExternalStore(subscribeSystem, systemDark);
  const choice = useSyncExternalStore(subscribeChoice, () =>
    boardId ? readChoice(boardId) : undefined,
  );
  const board = resolveTheme(choice, dark);
  const [siteMode, setSiteMode] = useState<Theme>(readInitialTheme);
  const theme = boardId ? board.mode : siteMode;
  const choose = useCallback(
    (id?: string) => {
      if (boardId) saveChoice(boardId, id);
    },
    [boardId],
  );

  useLayoutEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark", "nature");
    root.classList.add(theme);
    root.style.colorScheme = theme;
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) colorSchemeMeta.setAttribute("content", theme);
    if (!boardId) return;
    root.dataset.theme = board.id;
    root.dataset.landing = board.motion.landing;
    const tokens = variables(board);
    for (const [key, value] of Object.entries(tokens)) root.style.setProperty(key, value);
    const restoreTabIcon = showTabIcon(board.id);
    return () => {
      restoreTabIcon();
      delete root.dataset.theme;
      delete root.dataset.landing;
      for (const key of Object.keys(tokens)) root.style.removeProperty(key);
    };
  }, [boardId, board, theme]);

  const setTheme = useCallback(
    (mode: Theme) => {
      if (boardId) return choose(resolveTheme(undefined, mode === "dark").id);
      setSiteMode(mode);
      try {
        localStorage.setItem("theme", mode);
      } catch {
        /* restricted browser */
      }
    },
    [boardId, choose],
  );
  const toggleTheme = useCallback(
    () => setTheme(theme === "light" ? "dark" : "light"),
    [theme, setTheme],
  );

  const value = useMemo(
    () => ({ board, boardId, choice, choose, theme, toggleTheme, setTheme }),
    [board, boardId, choice, choose, theme, toggleTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
