/**
 * Canonical JSON serialization.
 *
 * The whole protocol rests on one property: the SAME receipt must ALWAYS
 * produce the SAME bytes, on every device and in every language — otherwise
 * the CID anchored in the memo would never reproduce. Rules (SPEC.md §3):
 *
 *  1. Object keys sorted lexicographically (by UTF-16 code units), recursively.
 *  2. No insignificant whitespace.
 *  3. Strings escaped per standard JSON (`JSON.stringify` on the string).
 *  4. Numbers must be safe integers. Floats are REJECTED — floating point
 *     does not canonicalize across platforms; amounts must be decimal strings.
 *  5. Output bytes are UTF-8.
 */

/** Encodes `value` into canonical JSON bytes (UTF-8). Throws on floats. */
export function canonicalJsonBytes(value: unknown): Uint8Array {
  return new TextEncoder().encode(canonicalJsonString(value));
}

/** Canonical JSON as a string. Prefer `canonicalJsonBytes` for hashing. */
export function canonicalJsonString(value: unknown): string {
  const parts: string[] = [];
  write(value, parts);
  return parts.join("");
}

function write(value: unknown, out: string[]): void {
  if (value === null) {
    out.push("null");
  } else if (typeof value === "boolean") {
    out.push(value ? "true" : "false");
  } else if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(
        "Non-integer numbers are not canonical — encode amounts as strings",
      );
    }
    out.push(String(value));
  } else if (typeof value === "string") {
    out.push(JSON.stringify(value));
  } else if (Array.isArray(value)) {
    out.push("[");
    value.forEach((item, i) => {
      if (i > 0) out.push(",");
      write(item, out);
    });
    out.push("]");
  } else if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    out.push("{");
    keys.forEach((key, i) => {
      if (i > 0) out.push(",");
      out.push(JSON.stringify(key), ":");
      write(record[key], out);
    });
    out.push("}");
  } else {
    throw new Error(`Not a JSON value: ${typeof value}`);
  }
}
