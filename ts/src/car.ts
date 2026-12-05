/**
 * Batch archives — many receipts in ONE upload (a CARv1 file), each still at its own CID.
 *
 * Pinning services bill and limit by file count, while receipts are ~1-2 KB each. Packing a week of receipts into
 * one CAR keeps a free tier free for years. The archive holds every receipt as a raw block at exactly its anchor
 * CID, plus a small dag-cbor root block that links them all, so pinning the root keeps every receipt available.
 *
 * Layout (SPEC.md §7.1): header {roots:[root], version:1}, then the root block, then each receipt block.
 * Root block = dag-cbor array of CID links; root CID = CIDv1 dag-cbor (0x71) sha2-256.
 */

import { canonicalJsonBytes } from "./canonical.js";
import { cidV1RawSha256, decodeCidV1 } from "./cid.js";
import type { Receipt } from "./receipt.js";

/** A dag-cbor block must stay well under the 1 MiB block limit: 41 bytes per link keeps this at ~0.8 MiB. */
export const MAX_RECEIPTS_PER_ARCHIVE = 20_000;

export interface ReceiptArchive {
  /** CIDv1 dag-cbor of the root block; pin this. */
  root: string;
  /** The receipts' anchor CIDs, in archive order. */
  cids: string[];
  /** The CARv1 bytes to upload. */
  car: Uint8Array;
}

/** Packs receipts (or any canonical documents) into one CARv1 archive. Duplicates are stored once. */
export async function receiptArchive(receipts: Receipt[]): Promise<ReceiptArchive> {
  const blocks = new Map<string, Uint8Array>();
  for (const r of receipts) {
    const bytes = canonicalJsonBytes(r);
    blocks.set(await cidV1RawSha256(bytes), bytes);
  }
  if (blocks.size === 0) throw new Error("Nothing to archive");
  if (blocks.size > MAX_RECEIPTS_PER_ARCHIVE) throw new Error(`At most ${MAX_RECEIPTS_PER_ARCHIVE} receipts per archive`);
  const cids = [...blocks.keys()];
  const rootBlock = concat([cborArrayHeader(cids.length), ...cids.map((c) => cborLink(decodeCidV1(c)))]);
  const rootCidBytes = await cidBytes(0x71, rootBlock);
  const header = concat([
    Uint8Array.of(0xa2),
    cborText("roots"), cborArrayHeader(1), cborLink(rootCidBytes),
    cborText("version"), Uint8Array.of(0x01),
  ]);
  const parts: Uint8Array[] = [varint(header.length), header, ...section(rootCidBytes, rootBlock)];
  for (const c of cids) parts.push(...section(decodeCidV1(c), blocks.get(c)!));
  return { root: "b" + base32(rootCidBytes), cids, car: concat(parts) };
}

function section(cid: Uint8Array, data: Uint8Array): Uint8Array[] {
  return [varint(cid.length + data.length), cid, data];
}

async function cidBytes(codec: number, data: Uint8Array): Promise<Uint8Array> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource));
  return concat([Uint8Array.of(0x01, codec, 0x12, 0x20), digest]);
}

/** CBOR tag 42 (IPLD link): byte string of 0x00 multibase-identity prefix + binary CID. */
function cborLink(cid: Uint8Array): Uint8Array {
  return concat([Uint8Array.of(0xd8, 0x2a), cborHead(2, cid.length + 1), Uint8Array.of(0x00), cid]);
}

function cborText(s: string): Uint8Array {
  const b = new TextEncoder().encode(s);
  return concat([cborHead(3, b.length), b]);
}

const cborArrayHeader = (n: number) => cborHead(4, n);

function cborHead(major: number, n: number): Uint8Array {
  const m = major << 5;
  if (n < 24) return Uint8Array.of(m | n);
  if (n < 0x100) return Uint8Array.of(m | 24, n);
  if (n < 0x10000) return Uint8Array.of(m | 25, n >> 8, n & 0xff);
  return Uint8Array.of(m | 26, (n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
}

function varint(n: number): Uint8Array {
  const out: number[] = [];
  while (n >= 0x80) { out.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); }
  out.push(n);
  return Uint8Array.from(out);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
function base32(data: Uint8Array): string {
  let out = "", buffer = 0, bits = 0;
  for (const byte of data) {
    buffer = ((buffer << 8) | byte) & 0xffff; bits += 8;
    while (bits >= 5) { bits -= 5; out += ALPHABET[(buffer >> bits) & 0x1f]; }
  }
  if (bits > 0) out += ALPHABET[(buffer << (5 - bits)) & 0x1f];
  return out;
}
