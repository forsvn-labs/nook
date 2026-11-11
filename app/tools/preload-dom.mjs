import { Window } from "happy-dom";

if (typeof globalThis.DOMParser === "undefined") {
  const window = new Window({ url: "https://nook.test/" });
  Object.defineProperty(globalThis, "DOMParser", {
    value: window.DOMParser,
    configurable: true,
  });
  if (typeof globalThis.HTMLElement === "undefined") {
    Object.defineProperty(globalThis, "HTMLElement", {
      value: window.HTMLElement,
      configurable: true,
    });
  }
  if (typeof globalThis.Node === "undefined") {
    Object.defineProperty(globalThis, "Node", {
      value: window.Node,
      configurable: true,
    });
  }
}

import { beforeEach } from 'bun:test';
import { IDBFactory } from 'fake-indexeddb';
beforeEach(() => Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() }));
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: new Window({ url: 'https://nook.test/' }).localStorage });
