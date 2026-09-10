import { Window } from "happy-dom";

if (typeof globalThis.DOMParser === "undefined") {
  const window = new Window({ url: "https://nook.test/" });
  Object.defineProperty(globalThis, "DOMParser", {
    value: window.DOMParser,
    configurable: true,
  });
}
