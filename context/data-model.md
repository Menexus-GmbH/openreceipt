# Data model and public APIs

Read `ts/src/receipt.ts:57` and `dart/openreceipt/lib/src/receipt.dart:16` alongside SPEC §8. Both builders produce this logical JSON shape.

| Field | Contract |
|---|---|
| `schema` | Literal `transfer_receipt.v1`, filled by the builder |
| `createdAt` | Caller-supplied ISO-8601 UTC string |
| `transfer.chainKey` | Network identifier string |
| `transfer.amount` | Decimal string, preserving its spelling |
| `transfer.note` | Display text, defaults to the empty string |
| `transfer.token` | String fields `tokenId` (empty for native currency) and `symbol`, integer `decimals` |
| `transfer.from`, `transfer.to` | Each has a required string `walletAddress` and a `displayName` defaulting to the empty string |
| `context` | Optional object with string keys and string, safe integer or boolean values. An empty object hashes differently from omission. |

These are portable inputs. The serializers enforce integer bounds when hashing. Neither verifier validates the receipt schema. The caller supplies `createdAt` in both packages despite the “set by builder” comment in SPEC §8.

SPEC §8 mentions an optional `transfer.txId` with an empty default. Neither builder emits this field. Adding it after anchoring breaks verification.

## Entry points

Import through `ts/src/index.ts` or `dart/openreceipt/lib/openreceipt.dart` when tracing the public surface. Consumers use the package names in the [overview](project-overview.md).

| Operation | API and return |
|---|---|
| Build | `makeReceipt` → typed Receipt in TypeScript, JSON map in Dart |
| Serialize | `canonicalJsonString` → text, `canonicalJsonBytes` → UTF-8 |
| Hash | `cidV1RawSha256` takes bytes, `receiptCid` takes a receipt. Both return CID text. |
| Inspect | `decodeCidV1` → binary raw SHA-256 CID or exception, `looksLikeCid` → boolean |
| Anchor | `memoForReceipt(receipt)` or `combinedMemo(flowId, receipt)` → text, `parseAnchor(memo)` → ParsedAnchor |
| Check | `verifyReceiptAgainstMemo` → VerifyResult, `verifyReceiptOnHedera` → MirrorVerifyResult in TypeScript or VerifyResult in Dart |
| TypeScript extras | [ReceiptStorage](features/storage.md) adapters and [receiptArchive](features/archives.md) |

TypeScript operations that hash return promises. Dart hashes and checks a supplied memo synchronously. Both mirror calls are asynchronous. Neither package implements an inbound API or database schema.
