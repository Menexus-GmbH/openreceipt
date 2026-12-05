# Changelog

## 0.2.0

### Changed

- Renamed to OpenReceipt: npm `@menexus-gmbh/openreceipt` (was `receipt-kit`), Dart `openreceipt`, repository `Menexus-GmbH/openreceipt`. Imports change from `receipt-kit` to `@menexus-gmbh/openreceipt`; the API and every CID are unchanged.
- Repository layout follows OpenQR: TypeScript moved to `ts/` (code unchanged), shared corpus in `fixtures/`, Dart in `dart/openreceipt`.

### Added

- Shared conformance corpus (`fixtures/`): canonical JSON (including the UTF-16 key-order and lone-surrogate traps), CIDs (FIPS 180 and kubo vectors), receipts and memo anchors. Generated from the TypeScript reference.
- Dart package `openreceipt`: canonical JSON, CIDv1(raw, sha2-256), `makeReceipt`, memo anchors and Hedera mirror verification with an injected HTTP getter. Passes the whole corpus.
- TypeScript test that runs the shared corpus.
- `receiptArchive`: packs many receipts into one CARv1 (each at its own anchor CID, a dag-cbor root linking all) for pinning services that limit file count. Checked against `@ipld/car` and `@ipld/dag-cbor` (test-only dependencies).

No protocol change: every existing receipt keeps its CID.

## 0.1.1

Conformance fixes from Circle's review (F1–F4): UTF-16 key sort, lone surrogates, `/` unescaped, `0x` EVM hashes in verification, unanchored degraded mode.

## 0.1.0

On-chain-anchored transfer receipts: build, anchor the CID in the memo, store anywhere after success, verify forever.
