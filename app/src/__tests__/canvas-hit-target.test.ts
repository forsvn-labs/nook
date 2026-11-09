import { describe, expect, test } from 'bun:test';
import { isCanvasBackground, isMarqueeBackground } from '../hooks/use-canvas-interaction';

describe('canvas card hit targets', () => {
  test('a card shell and its children are never empty canvas', () => {
    const document = new DOMParser().parseFromString('<html><body></body></html>', 'text/html');
    const canvas = document.createElement('div');
    canvas.className = 'canvas-grid';
    const shell = document.createElement('div');
    shell.dataset.noteId = 'existing';
    const content = document.createElement('div');
    shell.append(content);
    canvas.append(shell);
    for (const target of [shell, content]) {
      expect(isCanvasBackground(target)).toBe(false);
      expect(isMarqueeBackground(target)).toBe(false);
    }
    expect(isCanvasBackground(canvas)).toBe(true);
    expect(isMarqueeBackground(canvas)).toBe(true);
  });
});
