# Verification

`ts/src/verify.ts` and `dart/openreceipt/lib/src/verify.dart` expose two checks. For a supplied memo, verifyReceiptAgainstMemo recomputes the receipt CID and requires exact equality with a parsed anchor. A missing anchor or mismatch yields a `VerifyResult` with `ok: false`. In TypeScript await the promise before checking `result.ok`. Testing the result object itself would treat failure as truthy. Compare any expected flow ID separately.

## Hedera mirror flow

verifyReceiptOnHedera takes the receipt and transaction reference. Set mirrorBase explicitly for other networks. Both default to `https://mainnet-public.mirrornode.hedera.com` regardless of chainKey. TypeScript accepts optional fetchImpl and otherwise uses global fetch. Dart requires a MirrorGet named get accepting a Uri and returning a future with integer status and string body.

| Input | GET relative to mirrorBase | Next step |
|---|---|---|
| Native mirror ID or any input outside the hash pattern | `/api/v1/transactions/{transactionId}` | Read transactions |
| Lowercase 0x prefix followed by 64 hex digits | `/api/v1/contracts/results/{hash}` | Extract timestamp |
| Resolved timestamp | `/api/v1/transactions?timestamp={timestamp}` | Read transactions |

Validate the transaction reference before lookup. Both implementations interpolate it directly into the URL. Only the first transaction is used. Decode memo_base64 as UTF-8 after base64 decoding. Run the memo check and require result equal to SUCCESS. This does not compare token, amount or parties to actual transfers.

- Results include ok and computedCid, plus anchoredCid, flowId and reason when available. Mirror results add the input transactionId and may include transactionResult and consensusTimestamp.
- Non-2xx responses, absent contract timestamps and missing transaction rows return failed results. A lookup failure leaves settlement unknown. Network exceptions, malformed JSON, bad base64 or invalid receipt numbers can escape. For malformed UTF-8 in decoded memo bytes, Dart can throw while TypeScript’s default TextDecoder substitutes replacement characters. Handle exceptions separately.
- SPEC §9 describes issuer receipts marked with anchored false and txRef in context. Neither verifier implements this fallback. Without an anchor, require separate success and transfer-list checks and communicate the weaker proof.

`ts/test/receipt_kit.test.ts:172` and `dart/openreceipt/test/verify_test.dart:38` cover tampering, combined memos, mirror success and failure, EVM resolution and unknown hashes using injected responses.
