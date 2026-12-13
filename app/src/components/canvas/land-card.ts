// A landing belongs to one placement, not to the lifetime of a mounted card.
// Animate the inner layer so the shell keeps its saved translate3d coordinates.
export function landCard(shell: Element | null | undefined) {
  const layer = shell?.firstElementChild;
  if (!layer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  layer.classList.add("note-pop-in");
  const clear = () => layer.classList.remove("note-pop-in");
  // Bringing a lower card forward moves its DOM node. The browser cancels
  // the old animation and creates a replacement on the reinserted layer.
  // Follow each replacement once. WebKit can keep reporting the cancelled
  // animation, and re-reading it would spin forever on rejected promises.
  const seen = new Set<Animation>();
  const trackLanding = () => {
    const landing = layer
      .getAnimations()
      .find((animation) => animation instanceof CSSAnimation && !seen.has(animation));
    if (!landing) return clear();
    seen.add(landing);
    void landing.finished.then(clear, trackLanding);
  };
  trackLanding();
}
