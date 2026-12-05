# Shared conformance corpus

Every implementation must reproduce these files exactly. They are generated from the TypeScript reference
(`node fixtures/generate.mjs` after building `ts/`) and read directly by the TypeScript and Dart tests.

| File | Cases |
|---|---|
| `canonical.json` | Canonical JSON for valid inputs (key order by UTF-16 code units, escaping, lone surrogates, integers) and inputs that must be refused (floats, unsafe integers). |
| `cid.json` | CIDv1(raw, sha2-256) of byte strings, including the FIPS 180 `abc` and kubo empty-file vectors, and strings that are not anchors. |
| `receipts.json` | `makeReceipt` input, the receipt it builds, its canonical text and its CID. |
| `memos.json` | Memo parsing (plain, combined, padded, foreign) and combined-memo building and refusals. |
