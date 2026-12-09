/**
 * A `position: fixed` element is trapped inside any ancestor that has a
 * transform, filter or its own stacking context (cards lift on hover, for
 * example). To let an enlarged video cover the whole window, neutralise those
 * ancestor styles while it is enlarged. Returns a function that restores them.
 */
const PROPS = ["transform", "filter", "backdrop-filter", "will-change", "contain", "isolation", "z-index"] as const;

export function freeFromAncestors(el: HTMLElement): () => void {
  const saved: Array<[HTMLElement, string, string, string]> = [];
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    for (const prop of PROPS) {
      saved.push([a, prop, a.style.getPropertyValue(prop), a.style.getPropertyPriority(prop)]);
      const neutral = prop === "will-change" || prop === "z-index" || prop === "isolation" ? "auto" : "none";
      a.style.setProperty(prop, neutral, "important");
    }
  }
  const overflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  return () => {
    for (const [a, prop, value, priority] of saved) {
      if (value) a.style.setProperty(prop, value, priority);
      else a.style.removeProperty(prop);
    }
    document.documentElement.style.overflow = overflow;
  };
}
