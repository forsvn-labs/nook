// Lettering that fills a sticker. CSS cannot measure words, so estimate each
// word's width in em, find the best break for every line count, and let the
// browser pick the largest that fits the card at its live size.
const WIDE = /[mwMW@%—]/;
const THIN = /[iljtfrI1.,;:!'’"()[\]|-]/;

function width(word: string) {
  let em = 0;
  for (const letter of word.normalize("NFD").replace(/\p{M}/gu, "")) {
    if (WIDE.test(letter)) em += 0.95;
    else if (THIN.test(letter)) em += 0.38;
    else if (/\p{Lu}/u.test(letter)) em += 0.74;
    else if (/\p{Ll}|\d/u.test(letter)) em += 0.61;
    else em += 1;
  }
  return em;
}

/** Narrowest box, in em, that holds the words on at most `lines` lines. */
function narrowest(words: number[], lines: number) {
  const space = 0.24;
  const fits = (box: number) => {
    let used = 1;
    let line = 0;
    for (const word of words) {
      if (line && line + space + word > box) {
        used++;
        line = word;
      } else line += (line && space) + word;
    }
    return used <= lines;
  };
  let low = Math.max(...words);
  let high = words.reduce((sum, word) => sum + word + space, 0);
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) high = middle;
    else low = middle;
  }
  return high;
}

/** A CSS length. The card sets --fw and --fh, the percent it may fill. */
export function fit(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean).map(width);
  if (!words.length) return "1em";
  const options = Array.from({ length: Math.min(words.length, 6) }, (_, i) => {
    const box = Math.max(1, narrowest(words, i + 1)).toFixed(2);
    return `min(var(--fw) * 1cqw / ${box}, var(--fh) * 1cqh / ${((i + 1) * 1.12).toFixed(2)})`;
  });
  return `max(${options.join(", ")})`;
}
