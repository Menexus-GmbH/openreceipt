# Shared conformance fixtures

The TypeScript reference generates four JSON files. Both `ts/test/fixtures.test.ts` and `dart/openreceipt/test/fixtures_test.dart` read those same files directly. Preserve their relative location when running tests.

| File | Assertions |
|---|---|
| `fixtures/canonical.json` | Exact text for valid JSON, rejection of fractional and unsafe numbers |
| `fixtures/cid.json` | Hex bytes to CID, including empty and abc vectors, plus invalid identifiers |
| `fixtures/receipts.json` | Input to defaulted receipt, canonical string and CID |
| `fixtures/memos.json` | Parsed CID and flow ID, accepted and refused combinations using a named receipt case |

For a quick check use the [focused commands](../setup-and-commands.md#focused-fixture-checks). Trace the case named `full receipt with context` from `receipts.json` to `memos.json` via `combined.receipt`. Dart’s test helper maps nested input to named arguments and also hashes the stored JSON directly.

If one language fails, isolate the earliest differing stage. Check test input mapping, Unicode handling and byte lengths. If both fail, inspect fixture edits and build freshness before assuming the expected output is wrong.

## Intentional protocol changes only

Treat corpus changes as protocol changes. Update `fixtures/generate.mjs` for new cases. From the root, compile the reference first because the generator imports compiled JavaScript.

```sh
(cd ts && npm ci --ignore-scripts && npm run build) && node fixtures/generate.mjs
```

This overwrites all four files. Review the diff against SPEC and previous anchors, record changes in `CHANGELOG.md` and run both [package gates](../setup-and-commands.md). A generator and implementation can share the same bug. Retain the independent vectors and archive decoder checks.
