/** Accept Vietnamese accents, casing and repeated whitespace in search fields. */
export function normalizeSearch(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u0111\u0110]/g, "d")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}
