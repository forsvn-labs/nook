// Keep generated SVG out of the document, clipboard and saved note. In image
// mode the browser disables scripts, links and external resource loads.
export async function diagramImage(source: string): Promise<HTMLImageElement | null> {
  if (!source.trim() || source.length > 50_000) return null;
  try {
    const { render } = await import("mermaid");
    const { svg, width } = await render("nook", source, { config: { securityLevel: "strict" } });
    const image = new Image();
    image.alt = "Mermaid diagram";
    image.className = "note-diagram";
    image.width = Math.ceil(width);
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await image.decode();
    return image;
  } catch {
    // Incomplete syntax or unavailable renderer: leave the original code visible.
    return null;
  }
}
