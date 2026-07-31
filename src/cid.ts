/**
 * Content identifiers (CIDs) — computed LOCALLY via WebCrypto. No network,
 * no service, works in every modern browser and Node ≥18.
 *
 * The anchor written to the transaction memo is a standard IPFS
 * **CIDv1 / raw codec / sha2-256 / base32lower** of the receipt's canonical
 * bytes. Because it's plain hashing, the anchor exists BEFORE any upload —
 * which is what lets the protocol put it in the memo of the very transaction
 * it describes, and only store the JSON after that transaction succeeds.
 *
 * Layout (SPEC.md §4):
 *   multihash  = 0x12 0x20 || sha256(bytes)         (34 bytes)
 *   cid bytes  = 0x01 0x55 || multihash             (36 bytes: v1, raw)
 *   cid string = 'b' || base32lower(cid bytes)      (59 chars, RFC 4648,
 *                                                    no padding)
 *
 * NOTE: a pinning service that wraps content in UnixFS/dag-pb may assign a
 * DIFFERENT CID to the same bytes. That doesn't matter for verification —
 * the protocol always verifies by re-hashing fetched bytes against the memo
 * anchor, never by trusting a service-assigned identifier (SPEC.md §6).
 */

const BASE32_ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";

/** Computes the CIDv1(raw, sha2-256) string for `bytes`. */
export async function cidV1RawSha256(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", bytes as BufferSource),
  );
  const cidBytes = new Uint8Array(4 + digest.length);
  cidBytes[0] = 0x01; // CID version 1
  cidBytes[1] = 0x55; // multicodec: raw
  cidBytes[2] = 0x12; // multihash: sha2-256
  cidBytes[3] = 0x20; // multihash digest length: 32
  cidBytes.set(digest, 4);
  return "b" + base32Encode(cidBytes);
}

/**
 * Decodes a base32lower CIDv1 string back to its bytes.
 * Throws if it is not a well-formed CID of this profile.
 */
export function decodeCidV1(cid: string): Uint8Array {
  if (!cid.startsWith("b")) {
    throw new Error('Expected base32lower CID (leading "b")');
  }
  const bytes = base32Decode(cid.slice(1));
  if (
    bytes.length !== 36 ||
    bytes[0] !== 0x01 ||
    bytes[1] !== 0x55 ||
    bytes[2] !== 0x12 ||
    bytes[3] !== 0x20
  ) {
    throw new Error("Not a CIDv1(raw, sha2-256)");
  }
  return bytes;
}

/** True when `s` is a plausible CIDv1(raw, sha2-256) anchor. */
export function looksLikeCid(s: string): boolean {
  try {
    decodeCidV1(s);
    return true;
  } catch {
    return false;
  }
}

function base32Encode(data: Uint8Array): string {
  let out = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of data) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32_ALPHABET[(buffer >> bits) & 0x1f];
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(buffer << (5 - bits)) & 0x1f];
  }
  return out;
}

function base32Decode(input: string): Uint8Array {
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of input) {
    const v = BASE32_ALPHABET.indexOf(ch);
    if (v < 0) throw new Error(`Invalid base32 character: ${ch}`);
    buffer = (buffer << 5) | v;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}
