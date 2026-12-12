# OpenReceipt

Agents should read the [context guide](context/README.md) before making changes.

**On-chain-anchored transfer receipts.** Build a receipt, anchor its content
CID in the transaction memo, store the JSON anywhere (or nowhere), verify it
forever — with **zero dependencies**, in any browser or Node ≥18.

The core idea: the *trust* lives in a content hash on the chain, not in where
the JSON is stored. Because the anchor is computed locally (plain hashing),
it goes into the memo of the very transaction it describes — and the JSON is
only stored **after** that transaction succeeds. A failed payment leaves no
orphan receipt and costs nothing.

Full protocol: [SPEC.md](./SPEC.md). Code and docs are MIT licensed, copyright Menexus GmbH.

## Packages

| Location | Package | Responsibility |
|---|---|---|
| `ts/` | `@menexus-gmbh/openreceipt` (npm) | TypeScript: build, canonicalize, CID, memo anchors, Hedera verification, storage adapters. Zero dependencies. |
| `dart/openreceipt` | `openreceipt` (pub) | Dart/Flutter: the same build, canonicalize, CID, memo and Hedera verification; network injected. |
| `fixtures/*.json` | Shared corpus | Canonical JSON, CIDs, receipts and memo cases every implementation must reproduce byte for byte. |

Both packages run the shared corpus directly, so a receipt built on a phone (Dart) and one built on a server
(TypeScript) get the same CID. A change to `fixtures/` is a protocol change; regenerate it only from the
TypeScript reference with `node fixtures/generate.mjs` and record it in the [changelog](CHANGELOG.md).

```
BUILD receipt ─→ ANCHOR cid in memo ─→ SUBMIT tx ─→ success? ─→ STORE json
     (local, free)      (59 bytes)                     └ no → nothing stored
```

## Install

```bash
npm install @menexus-gmbh/openreceipt
```

Zero runtime dependencies — uses the platform's WebCrypto and `fetch`.

## Quickstart

### 1. Build + anchor (before paying)

```ts
import { makeReceipt, memoForReceipt, combinedMemo } from "@menexus-gmbh/openreceipt";

const receipt = makeReceipt({
  createdAt: new Date().toISOString(),
  transfer: {
    chainKey: "hedera-mainnet",
    amount: "10.5",                       // decimal STRING, never a float
    note: "Invoice #123",
    token: { tokenId: "0.0.456858", symbol: "USDC", decimals: 6 },
    from: { walletAddress: "0.0.111222", displayName: "Alice" },
    to:   { walletAddress: "0.0.333444", displayName: "Bob" },
  },
});

// Plain memo — just the anchor:
const memo = await memoForReceipt(receipt);        // "bafkrei…" (59 chars)

// Or, when your memo already carries a flow id (e.g. a purchase intent):
const memo2 = await combinedMemo("intent-123", receipt); // "intent-123:bafkrei…"

// → submit your transaction with `memo`. On failure: stop. Nothing stored.
```

### 2. Store (only after the tx succeeded)

```ts
import { SelfHostedStorage, PinataStorage, InMemoryStorage } from "@menexus-gmbh/openreceipt";

// Tier 1 — your own backend (PUT/GET {base}/{cid}):
const storage = new SelfHostedStorage("https://api.example.com/receipts", {
  headers: async () => ({ Authorization: `Bearer ${await getToken()}` }),
});

// Tier 2 — IPFS pinning, bring your own key:
// const storage = new PinataStorage(process.env.PINATA_JWT!);

const stored = await storage.store(receipt);  // { cid, url, providerId? }
```

Storage is optional — **Tier 0** is handing the user the JSON (download /
share). It stays verifiable forever either way.

### 3. Verify (anyone, anytime)

```ts
import { verifyReceiptOnHedera } from "@menexus-gmbh/openreceipt";

const result = await verifyReceiptOnHedera(receipt, "0.0.111222-1784969575-699000173");
// { ok: true, computedCid, anchoredCid, transactionResult: "SUCCESS", … }
```

Two checks, both trustless: the receipt's hash must equal the memo anchor
(integrity), and the anchoring transaction must exist with `SUCCESS`
(existence). Storage is never trusted — bytes are always re-hashed.

Offline / custom-chain variant: `verifyReceiptAgainstMemo(receipt, memo)`.

## API surface

| Function / class | Purpose |
| --- | --- |
| `makeReceipt(input)` | build a `transfer_receipt.v1` receipt |
| `receiptCid(receipt)` | the anchor CID (CIDv1 · raw · sha2-256 · base32) |
| `memoForReceipt(receipt)` / `combinedMemo(flowId, receipt)` | memo builders (≤100 bytes, Hedera-safe) |
| `parseAnchor(memo)` | tolerant memo parser (`{flowId?, cid?}`) |
| `verifyReceiptAgainstMemo(receipt, memo)` | integrity check |
| `verifyReceiptOnHedera(receipt, txId, opts?)` | integrity + existence via a mirror node |
| `canonicalJsonBytes/String(value)` | the canonical serializer (SPEC §3) |
| `cidV1RawSha256(bytes)` / `decodeCidV1` / `looksLikeCid` | CID primitives |
| `ReceiptStorage` + `InMemoryStorage` / `SelfHostedStorage` / `PinataStorage` | pluggable storage tiers |

## Design notes

* **Why a CID and not a bare hash?** Same cost, but the anchor doubles as an
  IPFS address — anyone can re-pin a receipt and the chain still vouches for
  it. CID output is ecosystem-checked against kubo's vector in the tests.
* **Why must amounts be strings?** Floats don't canonicalize across
  platforms; a single bit of drift changes the hash. The serializer rejects
  floats outright.
* **Pinning services may show a different CID** (they often wrap content in
  UnixFS/dag-pb). Harmless: that value is kept as a `providerId` locator;
  verification always re-hashes fetched bytes against the on-chain anchor.
* **Failed transactions:** the anchor exists only in the failed tx's memo —
  a dead end referencing content that was never stored or paid for. By
  construction there is nothing to clean up.

## Development

```bash
npm install
cd ts && npm ci --ignore-scripts && npm test   # 28 tests incl. the shared corpus
cd dart/openreceipt && dart pub get && dart test && dart analyze   # 10 tests incl. the shared corpus
```

## License

[MIT](./LICENSE)
