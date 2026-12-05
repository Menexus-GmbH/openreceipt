/**
 * Storage adapters — WHERE the receipt JSON lives is a deployment choice,
 * never a protocol requirement (SPEC.md §7).
 *
 * The trust anchor is the CID in the transaction memo; storage only has to
 * return bytes that hash to it. The tiers:
 *
 *  - Tier 0 — none: hand the user the JSON (download/share). Fully
 *    verifiable forever with zero infrastructure. No adapter needed.
 *  - Tier 1 — self-hosted: your own backend/DB serves `GET /receipts/<cid>`.
 *  - Tier 2 — IPFS pinning (bring your own key): Pinata, Filebase, …
 *  - Tier 3 — Arweave/Irys permanence (bring your own key).
 *
 * Every tier anchors the SAME CID on-chain, so storage can be switched later
 * without touching what the chain says.
 */

import { canonicalJsonBytes } from "./canonical.js";
import { receiptCid } from "./anchor.js";
import type { Receipt } from "./receipt.js";

export interface StoredReceipt {
  /** The protocol anchor CID (always the locally computed one). */
  cid: string;
  /** Where the bytes can be fetched from (gateway/endpoint URL). */
  url: string;
  /**
   * The identifier the storage service itself uses, when it differs from the
   * anchor CID (e.g. a dag-pb CID from a pinning service, or an Arweave txId).
   */
  providerId?: string;
}

export interface ReceiptStorage {
  /** Stores the receipt (call ONLY after the anchoring tx succeeded). */
  store(receipt: Receipt): Promise<StoredReceipt>;
  /** Fetches receipt JSON previously stored by this adapter. */
  fetch(ref: StoredReceipt): Promise<Receipt>;
}

/** In-memory adapter — for tests and demos. */
export class InMemoryStorage implements ReceiptStorage {
  private readonly items = new Map<string, string>();

  async store(receipt: Receipt): Promise<StoredReceipt> {
    const cid = await receiptCid(receipt);
    this.items.set(cid, new TextDecoder().decode(canonicalJsonBytes(receipt)));
    return { cid, url: `memory://${cid}` };
  }

  async fetch(ref: StoredReceipt): Promise<Receipt> {
    const json = this.items.get(ref.cid);
    if (json === undefined) throw new Error(`Not stored: ${ref.cid}`);
    return JSON.parse(json) as Receipt;
  }
}

/**
 * Tier 1 — your own backend.
 *
 * Contract it expects (implement with ~20 lines in any server):
 *   PUT  {baseUrl}/{cid}   body: receipt JSON   (auth via `headers`)
 *   GET  {baseUrl}/{cid}   -> receipt JSON
 */
export class SelfHostedStorage implements ReceiptStorage {
  constructor(
    private readonly baseUrl: string,
    private readonly options?: {
      /** e.g. () => ({ Authorization: `Bearer ${token}` }) */
      headers?: () => Promise<Record<string, string>>;
      fetchImpl?: typeof fetch;
    },
  ) {}

  private get fetchImpl(): typeof fetch {
    return this.options?.fetchImpl ?? fetch;
  }

  async store(receipt: Receipt): Promise<StoredReceipt> {
    const cid = await receiptCid(receipt);
    const url = `${this.baseUrl.replace(/\/$/, "")}/${cid}`;
    const headers = (await this.options?.headers?.()) ?? {};
    const res = await this.fetchImpl(url, {
      method: "PUT",
      headers: { "content-type": "application/json", ...headers },
      body: new TextDecoder().decode(canonicalJsonBytes(receipt)),
    });
    if (!res.ok) throw new Error(`Store failed: HTTP ${res.status}`);
    return { cid, url };
  }

  async fetch(ref: StoredReceipt): Promise<Receipt> {
    const res = await this.fetchImpl(ref.url);
    if (!res.ok) throw new Error(`Fetch failed: HTTP ${res.status}`);
    return (await res.json()) as Receipt;
  }
}

/**
 * Tier 2 — Pinata (IPFS pinning), bring your own JWT.
 *
 * NOTE: Pinata may assign its own (dag-pb) CID to the pinned content; that
 * value is kept in `providerId` and used for gateway retrieval, while the
 * protocol anchor stays the locally computed raw CID. Verification re-hashes
 * fetched bytes, so the difference is harmless (SPEC.md §6–7).
 */
export class PinataStorage implements ReceiptStorage {
  constructor(
    private readonly jwt: string,
    private readonly options?: {
      gatewayBase?: string; // default: public Pinata gateway
      fetchImpl?: typeof fetch;
    },
  ) {}

  private get fetchImpl(): typeof fetch {
    return this.options?.fetchImpl ?? fetch;
  }

  async store(receipt: Receipt): Promise<StoredReceipt> {
    const cid = await receiptCid(receipt);
    const res = await this.fetchImpl(
      "https://api.pinata.cloud/pinning/pinJSONToIPFS",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.jwt}`,
        },
        body: JSON.stringify({
          pinataContent: receipt,
          pinataMetadata: { name: `receipt-${cid}` },
        }),
      },
    );
    if (!res.ok) throw new Error(`Pinata pin failed: HTTP ${res.status}`);
    const body = (await res.json()) as { IpfsHash: string };
    const gateway =
      this.options?.gatewayBase ?? "https://gateway.pinata.cloud/ipfs";
    return {
      cid,
      providerId: body.IpfsHash,
      url: `${gateway.replace(/\/$/, "")}/${body.IpfsHash}`,
    };
  }

  async fetch(ref: StoredReceipt): Promise<Receipt> {
    const res = await this.fetchImpl(ref.url);
    if (!res.ok) throw new Error(`Fetch failed: HTTP ${res.status}`);
    return (await res.json()) as Receipt;
  }
}
