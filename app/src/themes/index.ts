import * as registry from "./registry";
import type { BoardTheme } from "./contract";

export const themes: BoardTheme[] = Object.values(registry).sort((a, b) =>
  a.name.localeCompare(b.name),
);

export function resolveTheme(id: string | undefined, dark: boolean): BoardTheme {
  return themes.find((theme) => theme.id === id) ?? (dark ? registry.pond : registry.squishy);
}
