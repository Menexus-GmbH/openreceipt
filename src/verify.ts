/**
 * Verification — the point of the whole protocol.
 *
 * A receipt is PROVEN by two independent checks (SPEC.md §6):
 *
 *  1. INTEGRITY  — hash the receipt's canonical bytes; the CID must equal the
 *     anchor in the transaction memo. (The chain vouches for the content.)
 *  2. EXISTENCE  — the anchoring transaction itself is on-chain and SUCCEEDED.
 *
 * Neither check trusts the storage layer: storage only has to hand back
 * bytes; if it tampers with them, check 1 fails.
 */

import { canonicalJsonBytes } from "./canonical.js";
import { cidV1RawSha256 } from "./cid.js";
import { parseAnchor } from "./anchor.js";
import type { Receipt } from "./receipt.js";

export interface VerifyResult {
  ok: boolean;
  /** The CID computed from the presented receipt bytes. */
  computedCid: string;
  /** The anchor CID found in the memo (if any). */
  anchoredCid?: string;
  /** The flow id part of a combined memo (if any). */
  flowId?: string;
  reason?: string;
}

/**
 * Check 1 (integrity): does this receipt hash to the anchor in this memo?
 * Accepts plain and combined memo formats.
 */
export async function verifyReceiptAgainstMemo(
  receipt: Receipt,
  memo: string,
): Promise<VerifyResult> {
  const computedCid = await cidV1RawSha256(canonicalJsonBytes(receipt));
  const anchor = parseAnchor(memo);
  if (!anchor.cid) {
    return {
      ok: false,
      computedCid,
      reason: "Memo carries no receipt anchor",
    };
  }
  const ok = anchor.cid === computedCid;
  return {
    ok,
    computedCid,
    anchoredCid: anchor.cid,
    flowId: anchor.flowId,
    ...(ok ? {} : { reason: "Receipt content does not match on-chain anchor" }),
  };
}

export interface MirrorVerifyResult extends VerifyResult {
  /** The on-chain transaction id that anchors the receipt. */
  transactionId: string;
  /** Consensus result of that transaction (e.g. "SUCCESS"). */
  transactionResult?: string;
  consensusTimestamp?: string;
}

/**
 * Checks 1 + 2 against a Hedera mirror node: fetches the transaction, decodes
 * its memo, and verifies the receipt against it.
 *
 * `transactionId` accepts either form:
 *  - mirror REST id `shard.realm.num-sss-nnn` (native transfers), or
 *  - an EVM transaction hash `0x…` (64 hex chars) — resolved via the mirror's
 *    `/contracts/results/{hash}` to its consensus timestamp, then to the
 *    wrapping Hedera transaction. (EVM-path payments are only addressable by
 *    hash from wallets like MetaMask.)
 *
 * `mirrorBase` defaults to the public mainnet mirror; pass the testnet URL or
 * your own provider as needed. `fetchImpl` is injectable for tests/
 * environments without global fetch.
 */
export async function verifyReceiptOnHedera(
  receipt: Receipt,
  transactionId: string,
  options?: {
    mirrorBase?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<MirrorVerifyResult> {
  const mirrorBase =
    options?.mirrorBase ?? "https://mainnet-public.mirrornode.hedera.com";
  const fetchImpl = options?.fetchImpl ?? fetch;

  // EVM hash → resolve to the wrapping Hedera transaction's timestamp.
  let lookupUrl = `${mirrorBase}/api/v1/transactions/${transactionId}`;
  if (/^0x[0-9a-fA-F]{64}$/.test(transactionId)) {
    const cr = await fetchImpl(
      `${mirrorBase}/api/v1/contracts/results/${transactionId}`,
    );
    if (!cr.ok) {
      const computedCid = await cidV1RawSha256(canonicalJsonBytes(receipt));
      return {
        ok: false,
        computedCid,
        transactionId,
        reason: `Mirror node contract-result lookup returned HTTP ${cr.status}`,
      };
    }
    const crBody = (await cr.json()) as { timestamp?: string };
    if (!crBody.timestamp) {
      const computedCid = await cidV1RawSha256(canonicalJsonBytes(receipt));
      return {
        ok: false,
        computedCid,
        transactionId,
        reason: "Contract result carries no consensus timestamp",
      };
    }
    lookupUrl = `${mirrorBase}/api/v1/transactions?timestamp=${crBody.timestamp}`;
  }

  const res = await fetchImpl(lookupUrl);
  if (!res.ok) {
    const computedCid = await cidV1RawSha256(canonicalJsonBytes(receipt));
    return {
      ok: false,
      computedCid,
      transactionId,
      reason: `Mirror node returned HTTP ${res.status}`,
    };
  }
  const body = (await res.json()) as {
    transactions?: Array<{
      memo_base64?: string;
      result?: string;
      consensus_timestamp?: string;
    }>;
  };
  const tx = body.transactions?.[0];
  if (!tx) {
    const computedCid = await cidV1RawSha256(canonicalJsonBytes(receipt));
    return {
      ok: false,
      computedCid,
      transactionId,
      reason: "Transaction not found on mirror node",
    };
  }

  const memo = tx.memo_base64
    ? new TextDecoder().decode(base64ToBytes(tx.memo_base64))
    : "";
  const integrity = await verifyReceiptAgainstMemo(receipt, memo);

  const succeeded = tx.result === "SUCCESS";
  return {
    ...integrity,
    ok: integrity.ok && succeeded,
    transactionId,
    transactionResult: tx.result,
    consensusTimestamp: tx.consensus_timestamp,
    ...(integrity.ok && !succeeded
      ? { reason: `Anchoring transaction result is ${tx.result}` }
      : {}),
  };
}

function base64ToBytes(b64: string): Uint8Array {
  // atob exists in browsers and Node ≥16.
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
