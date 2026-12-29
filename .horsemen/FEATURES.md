# Usage

Drop or paste anything onto a canvas. Each item becomes a card that stays where you put it.

## Start

Open [nook.forsvn.com](https://nook.forsvn.com). No account is needed. Cards stay in this browser until you download a board file.

## Features

### Cards from paste and drop

1. Open a board. Copy a link, an image or some text in another app.
2. Click empty canvas and press `Cmd/Ctrl+V`, or drop files onto the canvas.
3. Press `N` to add a blank note where you are.

**Result:** Each item becomes a typed card (note, link, image, video, audio, file, color, code or checklist) at the place you pasted or dropped it.

**Example:** Paste `https://www.youtube.com/watch?v=dQw4w9WgXcQ` to get a video card.

**Tip:** Paste into free space. Pasting while a note is open adds the text to that note.

**Limits:** 50 cards per board and 3 boards. Images up to 12 MB, video and audio up to 25 MB, other files up to 10 MB. Nook says why it refuses a larger file.

### Notes with rich text

1. Double-click a note, or tap it on a phone, to open the editor.
2. Type. Use the toolbar or shortcuts for bold, italic, lists, tasks and code. `Cmd/Ctrl+K` adds a link.
3. Press `Cmd/Ctrl+S` or close the editor.

**Result:** The note card shows the new text. A reload restores the latest change.

**Example:** Type `- [ ] buy milk` to start a task list.

**Tip:** Press `Escape` to close the note. Your text is saved.

**Limits:** Notes hold rich text only. Images go on their own cards.

### Paste Markdown and edit diagrams

1. Paste the example below onto the board or into an open note.
2. If you pasted onto the board, double-click the new card or tap it on a phone.
3. Select a table cell to edit it.
4. Select **Show source** to change the diagram. Select **Save** to download Markdown with the diagram source.

**Result:** The note shows an editable table and a flowchart from Visitor to Trial.

You can also drop a Markdown file onto the board. A file marked as Markdown stays editable even if it contains only a link or code. If the file or its formatted text exceeds the note limit, Nook keeps the original file as a document.

**Example:** Copy this Markdown, including the lines with backticks.

````markdown
| Stage | Count |
| ----- | ----- |
| Trial | 40    |

```mermaid
flowchart LR
  A[Visitor] --> B[Trial]
```
````

**Tip:** Scroll sideways to read wide diagrams on a phone.

**Limits:** If Nook cannot draw the diagram or the source exceeds 50,000 characters, the code stays visible.

### Arrange the canvas

1. Click a card to select it. Double-click it or press `Enter` to open it. On a phone, tap to open and hold to select.
2. Drag a card to move it. Drag any edge or corner of a selected card to resize it.
3. Scroll to pan, or hold `Space` and drag. Zoom with `Cmd/Ctrl` + scroll, a pinch, or `+` and `-`.
4. Drag a box to select many cards. Drag a corner of the selection to resize them together.
5. Press `Cmd/Ctrl+G` to put the selection in a drop space. Drop spaces resize too.

**Result:** Cards stay where you put them after a reload.

**Example:** Select three cards, press `Cmd/Ctrl+G`, then drag the space to move all three.

**Tip:** Hold `Alt` while you drag to leave a copy. Hold `Shift` while you resize to keep the shape. Pictures and video keep their shape unless you hold `Shift`.

**Limits:** A card can be from 96 to 2000 px on each side. Zoom goes from 10% to 400%. Undo covers the last 100 board changes until you reload or change boards.

### Hotkeys

1. Open a board and click empty canvas.
2. Press `?` to see the full list.
3. Press a key from this table.

| Key                              | Action                                            |
| -------------------------------- | ------------------------------------------------- |
| `N` or `T`                       | New text card                                     |
| `F`                              | New drop space                                    |
| `Enter`                          | Open the selected card                            |
| `Escape`                         | Close the card, or clear the selection            |
| `Backspace` or `Delete`          | Delete the selection                              |
| `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z` | Undo, redo                                        |
| `Cmd/Ctrl+D`, `C`, `X`, `A`      | Duplicate, copy, cut, select all                  |
| Arrow keys                       | Move the selection. Add `Shift` for a larger step |
| `0`, `Shift+2`, `Cmd/Ctrl+0`     | Fit the board, zoom to the selection, 100%        |

**Result:** The board does the action at once.

**Example:** Press `N` to add a text card.

**Tip:** Hold `Shift` with an arrow key to move the selection in larger steps.

**Limits:** Hotkeys pause while you type in a field or a card.

### Command palette

1. Select **Search** or press `Cmd/Ctrl+K` on the canvas.
2. Type part of a card's text or a command name.
3. Press `Enter` on a result.

**Result:** The canvas moves to the card, or the command runs.

**Example:** Press `Cmd/Ctrl+K` and type `ferry` to find the ferry ticket card.

**Tip:** Use it to bring back a card that is far off screen.

**Limits:** Search covers the current board only.

### Copy and export

1. Select one or more cards.
2. Press `Cmd/Ctrl+C`.
3. Paste into another app.

**Result:** The other app receives text, rich HTML, or CSV for table data.

**Example:** Copy a data card and paste it into a spreadsheet as `CSV` rows.

**Tip:** Copy a single image card to paste the picture itself.

**Limits:** The format depends on what the other app accepts.

### Portable boards

1. Right-click empty canvas and choose **download this nook**.
2. Keep the `.nook.json` file.
3. In another browser, open Nook. Right-click empty canvas and choose **open a nook file**, or use the command palette.

**Result:** The board opens with its cards, positions, groups and original media.

**Example:** Download `trip.nook.json`, then import it on a second computer.

**Tip:** Download a copy before you clear site data or change browsers.

**Limits:** The download stops if an original media file is missing. Nook names the card.

### Themes

1. Open a board. On your first visit, the theme picker opens.
2. Choose one of the eight board themes, or **Follow system**.
3. To change it later, select the palette beside **Search**.

**Result:** The board, its cards and the browser tab icon change their look. Text notes get one of four objects per theme, such as a frog, a jar or a ticket. Cards do not move, and their content stays the same.

**Example:** Choose `Night Pond` for a dark pond with a ripple when a card lands. See [board themes](../docs/themes.md).

**Tip:** **Follow system** uses Squishy Toy Box in light mode and Night Pond in dark mode. Sound is off until you turn it on for this tab.

**Limits:** The choice applies to this board in this browser. Opening a file with a theme on an empty board restores its look. Adding cards to a board that already has cards keeps its current theme.

### Support

1. Open the [home page](https://nook.forsvn.com).
2. Select the GitHub Sponsors link.

**Result:** GitHub Sponsors opens in a new tab.

**Example:** Open `https://github.com/sponsors/hungv47`.

**Tip:** Support is optional.

**Limits:** Nook stays free. Support unlocks nothing.

## Limits

- No sign-in or sync on the live site. The backend code exists but is not live.
- Browser storage is not a full offline workspace. Download a board file to keep a copy.
- Edits in an old tab need an export before reload. Do not clear site data.
