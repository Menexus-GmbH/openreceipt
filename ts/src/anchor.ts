/**
 * Memo anchors — how the receipt's CID gets onto the chain.
 *
 * Two formats (SPEC.md §5), both within Hedera's 100-byte memo limit:
 *
 *  - plain:    `<cid>`            — 59 bytes
 *  - combined: `<flowId>:<cid>`   — for flows whose memo already carries a
 *    meaning (e.g. a credit-purchase intent id). The flow's own verifier
 *    keeps matching on the LEFT part; the receipt anchor rides on the RIGHT.
 */

import { canonicalJsonBytes } from "./canonical.js";
import { cidV1RawSha256, looksLikeCid } from "./cid.js";
import type { Receipt } from "./receipt.js";

/** Max memo bytes on Hedera. Other chains: adjust in your integration. */
export const MAX_MEMO_BYTES = 100;

/** Computes a receipt's anchor CID (this is what goes on-chain). */
export async function receiptCid(receipt: Receipt): Promise<string> {
  return cidV1RawSha256(canonicalJsonBytes(receipt));
}

/** Plain memo: just the CID. */
export async function memoForReceipt(receipt: Receipt): Promise<string> {
  return receiptCid(receipt);
}

/**
 * Combined memo `"<flowId>:<cid>"` for flows whose memo already carries an id
 * (e.g. a purchase intent). Throws when the result exceeds `MAX_MEMO_BYTES`
 * or when `flowId` contains `:`.
 */
export async function combinedMemo(
  flowId: string,
  receipt: Receipt,
): Promise<string> {
  if (flowId.includes(":")) {
    throw new Error('flowId must not contain ":"');
  }
  const memo = `${flowId}:${await receiptCid(receipt)}`;
  const byteLength = new TextEncoder().encode(memo).length;
  if (byteLength > MAX_MEMO_BYTES) {
    throw new Error(
      `Memo is ${byteLength} bytes; max is ${MAX_MEMO_BYTES}. Shorten flowId.`,
    );
  }
  return memo;
}

/** The parsed content of an on-chain memo. */
export interface ParsedAnchor {
  /** The flow id (left of `:`), or undefined for a plain CID memo. */
  flowId?: string;
  /** The receipt anchor CID, or undefined when the memo carries none. */
  cid?: string;
  /** The raw memo text. */
  raw: string;
}

/**
 * Parses a memo that may be `<cid>`, `<flowId>:<cid>`, or something else
 * entirely (returns `cid: undefined` in that case — never throws, since memos
 * in the wild contain anything).
 */
export function parseAnchor(memo: string): ParsedAnchor {
  const trimmed = memo.trim();
  if (looksLikeCid(trimmed)) {
    return { cid: trimmed, raw: memo };
  }
  const sep = trimmed.lastIndexOf(":");
  if (sep > 0) {
    const right = trimmed.slice(sep + 1);
    if (looksLikeCid(right)) {
      return { flowId: trimmed.slice(0, sep), cid: right, raw: memo };
    }
  }
  return { raw: memo };
}
