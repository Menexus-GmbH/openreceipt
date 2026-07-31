# On-Chain-Anchored Transfer Receipts — Protocol Specification

**Version:** 1 (schema `transfer_receipt.v1`) · **Status:** draft · **License:** MIT

## 1. Purpose

A *transfer receipt* is a small JSON document describing one settled value
transfer. This spec makes such receipts **tamper-evident and independently
verifiable forever**, by anchoring a content hash of the receipt in the memo
of the very transaction it describes — while guaranteeing that **no permanent
artifact is created for a transaction that fails**.

The two problems it solves:

1. **Trust** — anyone can prove a receipt is exactly what was agreed at
   payment time, using only public chain data. No issuer signature required
   (though one can be layered on).
2. **Ordering** — receipts must never exist for failed payments. Storage
   happens strictly *after* on-chain success; only the (free, local) hash
   exists before.

## 2. Flow

```
1. BUILD    receipt JSON (all fields final — including createdAt)
2. ANCHOR   memo = CID(receipt)            ← local hash, no upload, no cost
3. SUBMIT   the transaction with that memo
4a. FAILED  → done. Nothing was stored, nothing was paid for. No orphan.
4b. SUCCESS → store the receipt JSON anywhere (§7) — or nowhere: hand it
              to the user. It is verifiable either way.
5. VERIFY   (anytime, by anyone) — §6
```

## 3. Canonical serialization

The anchor only reproduces if serialization is byte-stable. Rules:

1. Object keys sorted lexicographically by **UTF-16 code units**, recursively.
   ⚠ This differs from code-point order for supplementary-plane characters
   (e.g. U+1F600 sorts *before* U+E000 in UTF-16 order, *after* it in
   code-point order). Languages whose default string sort is by code point
   (e.g. Python's `sorted()`) MUST sort by the string's UTF-16 encoding —
   conformance vectors for this trap ship in the test suite.
2. No insignificant whitespace.
3. Strings escaped exactly as standard JSON (`JSON.stringify` semantics).
   Lone surrogates MUST be `\uXXXX`-escaped (never emitted raw); canonical
   output is therefore always valid UTF-8. `/` is NOT escaped.
4. Numbers MUST be integers. Floats are forbidden — decimal amounts are
   carried as strings (`"10.5"`).
5. Bytes are UTF-8 (guaranteed well-formed by rule 3).

## 4. The anchor (CID)

The anchor is a standard IPFS **CIDv1 · raw codec · sha2-256 · base32lower**
over the canonical bytes:

```
multihash  = 0x12 0x20 || sha256(canonical_bytes)     (34 bytes)
cid_bytes  = 0x01 0x55 || multihash                   (36 bytes)
anchor     = "b" || base32lower(cid_bytes)            (59 chars, RFC 4648, no padding)
```

Why a CID rather than a bare hash: identical cost, but the anchor doubles as
an IPFS address — content pinned as raw blocks resolves at this exact CID,
and any independent party can re-pin a receipt and the chain still vouches
for it. (Interop is pinned by test vector: the empty input anchors to
`bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku`, matching
kubo/ipfs.)

## 5. Memo formats

Both fit Hedera's 100-byte memo. Other chains: same anchor, chain-appropriate
field.

| Format   | Layout            | Use                                                        |
| -------- | ----------------- | ---------------------------------------------------------- |
| plain    | `<cid>`           | transfers whose memo is free                               |
| combined | `<flowId>:<cid>`  | flows whose memo already carries an id (e.g. a purchase-intent id). The flow's verifier keeps matching the LEFT part; the anchor rides on the RIGHT. `flowId` must not contain `:`. |

Parsers MUST treat memos that match neither format as "no anchor" (never an
error) — memos in the wild contain anything.

## 6. Verification

A receipt is PROVEN by two independent checks:

1. **Integrity** — canonically serialize the presented receipt, compute its
   CID, and compare with the anchor parsed from the transaction memo.
2. **Existence** — the anchoring transaction is on-chain with result
   `SUCCESS` (via any mirror/API of the chain).

Storage is **never trusted**: it only returns bytes; if they were altered,
check 1 fails. A storage service's own content identifier (e.g. a dag-pb CID
from a pinning service, or an Arweave txId) is a *locator*, not the anchor —
verification always re-hashes.

Optional third check for high-assurance flows: cross-check the receipt's
`transfer` fields (amount, token, parties) against the transaction's actual
on-chain transfer list.

## 7. Storage tiers (deployment choice, not protocol)

| Tier | Where                          | Cost      | Property                                   |
| ---- | ------------------------------ | --------- | ------------------------------------------ |
| 0    | nowhere — user keeps the JSON  | $0        | fully verifiable; user-held                |
| 1    | issuer's own backend           | ~$0       | convenient retrieval; issuer-held          |
| 2    | IPFS pinning (BYO key)         | free tier | decentralized copies, re-pinnable by anyone|
| 3    | Arweave (BYO key)              | per-item  | protocol-guaranteed permanence             |

All tiers anchor the **same CID** on-chain; storage can be added or switched
later without touching chain history.

## 8. Schema `transfer_receipt.v1`

```jsonc
{
  "schema": "transfer_receipt.v1",
  "createdAt": "2026-07-31T10:00:00.000Z",   // ISO-8601 UTC, set by builder
  "transfer": {
    "chainKey": "hedera-mainnet",
    "amount": "10.5",                         // decimal STRING
    "note": "Invoice #123",                   // display note (not the memo)
    "token": { "tokenId": "0.0.456858", "symbol": "USDC", "decimals": 6 },
    "from": { "walletAddress": "0.0.111222", "displayName": "Alice" },
    "to":   { "walletAddress": "0.0.333444", "displayName": "Bob" }
  },
  "context": { "intentId": "…", "credits": 1000 }   // optional; scalars only
}
```

* `transfer.txId` (optional, default `""`): normally left empty — the
  transaction is located *from* the anchor, not the other way round, because
  the tx id doesn't exist yet when the receipt is hashed.
* `context`: flow-specific extras; values restricted to JSON scalars.

## 9. Degraded mode — unanchored issuer receipts

Some payment paths physically cannot carry a memo (e.g. an ERC-20
`transfer()` submitted through an EVM wallet via a JSON-RPC relay — the relay
owns the wrapping transaction's memo). For those, an issuer MAY still emit a
receipt, but it MUST be explicitly marked:

```jsonc
"context": { "anchored": false, "txRef": "0x…" }
```

Verification of an unanchored receipt is **weaker and different in kind**:
integrity cannot be proven from the chain (no anchor); instead, verification
is (a) the referenced transaction exists with `SUCCESS`, and (b) the
receipt's `transfer` fields cross-check against the transaction's actual
on-chain transfer list (§6 optional check 3). UIs MUST render the distinction
(e.g. "issuer receipt" vs "chain-anchored receipt") and MUST NOT present
unanchored receipts as tamper-proof. Where the buyer's wallet supports memos
(e.g. HashPack on Hedera), issuers SHOULD prefer the anchored path.

## 10. Security notes

* **A receipt without its anchoring transaction proves nothing.** The chain
  record — an anchored, `SUCCESS` transaction — is the root of trust.
* The anchor commits to content, not authorship. If issuer attribution
  matters, add a detached signature over the same canonical bytes (e.g.
  RS256 + published JWKS) — out of scope for v1, deliberately layerable.
* Receipts may contain personal data (names, addresses). Tier ≥2 storage is
  public and permanent — issuers should minimize identity fields or obtain
  consent before pinning publicly.
