# CID and memo anchors

`ts/src/cid.ts` and `dart/openreceipt/lib/src/cid.dart` compute SHA-256 over canonical bytes. Prefix the 32-byte digest with hex `01 55 12 20` (CIDv1, raw, SHA-256, digest length). Encode the resulting 36 bytes as unpadded lowercase base32 with a leading `b`. The result is 59 ASCII bytes.

`ts/src/anchor.ts` and `dart/openreceipt/lib/src/anchor.dart` implement two layouts.

| Builder | Memo | Constraint |
|---|---|---|
| memoForReceipt | CID alone | Identical to receiptCid |
| combinedMemo | `<flowId>:<cid>` | No colon in flowId. Allow at most 40 UTF-8 bytes for the ID, including any multibyte characters. |

The 100-byte limit is MAX_MEMO_BYTES in TypeScript and maxMemoBytes in Dart. Use a nonempty ID without surrounding whitespace. For an empty ID use `memoForReceipt`. Passing an empty string to `combinedMemo` produces `:<cid>`, which parses without an anchor. Ten four-byte emoji fit exactly in the ID. Eleven exceed the budget.

Parsing preserves raw text, trims for matching and tries a plain CID first. Otherwise it splits at the last colon with a nonempty left side. The parser does not enforce the byte limit and can accept multi-colon prefixes that the builder refuses. Unrecognized text yields no CID. CID decoding checks alphabet, byte length and header. It does not check unused trailing bits. Always compare the full computed CID text.

See `ts/test/receipt_kit.test.ts:98` for independent vectors and `fixtures/memos.json` for shared parse and length boundaries.
