import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Window } from "happy-dom";
import { showTabIcon } from "../lib/tab-icon";
import { themes } from "../themes";

const original = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => {
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: new Window().document,
  });
});
afterEach(() => {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
});

function iconLink(href: string) {
  const link = document.createElement("link");
  link.rel = "icon";
  link.setAttribute("href", href);
  document.head.append(link);
  return link;
}

test("a board shows its theme's icon in every size, then gives the site icons back", () => {
  const small = iconLink("/favicon-16x16.png");
  const large = iconLink("/icon-512.png");
  const undo = showTabIcon("night-pond");
  expect(small.getAttribute("href")).toBe("/icon-night-pond.png");
  expect(large.getAttribute("href")).toBe("/icon-night-pond.png");
  undo();
  expect(small.getAttribute("href")).toBe("/favicon-16x16.png");
  expect(large.getAttribute("href")).toBe("/icon-512.png");
});

test("every theme has an icon file", () => {
  const missing = themes
    .map((theme) => `icon-${theme.id}.png`)
    .filter((name) => !existsSync(join(import.meta.dir, "../../public", name)));
  expect(missing).toEqual([]);
});
