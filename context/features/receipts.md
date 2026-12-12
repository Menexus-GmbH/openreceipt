# Building and serializing receipts

Use `ts/src/receipt.ts` or `dart/openreceipt/lib/src/receipt.dart` to assemble the [wire model](../data-model.md). TypeScript takes a nested transfer object. Dart flattens the token fields and uses fromWallet, fromName, toWallet and toName as named arguments. The translation in `dart/openreceipt/test/fixtures_test.dart:18` is a working example.

Builders supply defaults without validating timestamp syntax or decimal spelling. Dart accepts only strings, integers and booleans in builder context. Even an integral double fails this check. Integer range checks happen during serialization. TypeScript relies on ContextValue typing, which does not validate arbitrary runtime JSON. Check external input before using it. To verify a retrieved document, hash the document as received after parsing. Rebuilding it may discard fields.

## Canonical form

`ts/src/canonical.ts` and `dart/openreceipt/lib/src/canonical.dart` recursively sort object keys by UTF-16 code units, retain array order and omit insignificant whitespace. They use JSON string escaping, including lowercase escapes for lone surrogates, leave forward slashes alone and encode the result as UTF-8. Supplementary characters can sort before private-use BMP characters.

Use ordinary JSON values. General serialization supports null and arrays even though receipt context is narrower. Keep numbers within ±9,007,199,254,740,991 and integral. Integral doubles can serialize as integers in Dart. Fractional values fail. Encode transfer amounts as strings in every case.

## Tests and diagnosis

Both [fixture readers](conformance.md) compare built objects, canonical text and CIDs. `ts/test/receipt_kit.test.ts:38` starts dedicated ordering and escaping tests. For example, changing `"10.5"` to `"10.50"` changes canonical bytes even when the monetary value is equal. If hashes differ, compare the object defaults, then canonical text and UTF-8 bytes before investigating the digest.
