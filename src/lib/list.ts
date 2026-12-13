/** "a, b ,, A" -> ["a", "b"] (trimmed, de-duplicated case-insensitively, order kept). */
export function splitList(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of input.split(",")) {
    const value = part.trim();
    const key = value.toLowerCase();
    if (value && !seen.has(key)) {
      seen.add(key);
      out.push(value);
    }
  }
  return out;
}

export const joinList = (items: readonly string[] | undefined) =>
  (items ?? []).join(", ");
