/** Resolve supported provider pages to players, using exact host matching. */
export function getEmbeddedVideoUrl(source: string): string | null {
  let url: URL;
  try { url = new URL(source); } catch { return null; }
  if (!["https:", "http:"].includes(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);
  if (["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
    const id = host === "youtu.be" ? segments[0] : url.searchParams.get("v") || (["embed", "shorts"].includes(segments[0]) ? segments[1] : "");
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/embed/${id}?cc_load_policy=1` : null;
  }
  if (["vimeo.com", "player.vimeo.com"].includes(host)) {
    const id = host === "player.vimeo.com" && segments[0] === "video" ? segments[1] : segments[0];
    return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (["ted.com", "embed.ted.com"].includes(host) && segments[0] === "talks" && segments.length === 2 && /^[\w-]+$/.test(segments[1])) {
    return `https://embed.ted.com/talks/${segments[1]}`;
  }
  return null;
}
