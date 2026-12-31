// Only plain web addresses are allowed as a link, so a saved profile can never run code when tapped.
export function safeLink(text) {
  const raw = (text || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : "https://" + raw);
    return ["https:", "http:"].includes(url.protocol) && url.hostname.includes(".") && !url.username ? url.href : null;
  } catch { return null; }
}
