/** Shows a board theme's own icon in the browser tab. Returns the undo. */
export function showTabIcon(themeId: string) {
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
  const before = links.map((link) => link.getAttribute("href") ?? "");
  for (const link of links) link.setAttribute("href", `/icon-${themeId}.png`);
  return () => links.forEach((link, index) => link.setAttribute("href", before[index] ?? ""));
}
