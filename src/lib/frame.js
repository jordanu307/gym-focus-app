// Another website could show Spotter inside itself and trick you into tapping things. Only Spotter's own pages may.
let framed = window.top !== window;
try { framed &&= window.top.location.origin !== location.origin; } catch { framed = true; }
if (framed) {
  const link = Object.assign(document.createElement("a"), { href: location.origin + location.pathname, target: "_blank", rel: "noopener", textContent: "Open Spotter" });
  document.body.replaceChildren(link);
  throw new Error("Spotter doesn't run inside other websites.");
}
