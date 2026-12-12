# Code standards and golden path

Follow existing module boundaries. Keep serialization and hashing independent of transport. Put network access behind the existing injection points. Document any public contract and failure modes next to the export.

- TypeScript uses strict ES2022 NodeNext modules, explicit relative `.js` import suffixes, type-only imports and unchecked-index protection in `ts/tsconfig.json`. Preserve browser compatibility and the zero-runtime-dependency design. Use node:test and strict assertions.
- Dart uses recommended lints from `dart/openreceipt/analysis_options.yaml`, named builder parameters, JSON maps and records. Keep HTTP client choice with the caller. Exercise the public library with package:test.

## Golden path for a change

1. Identify the affected contract and write a failing example with synthetic input. For a shared rule, reproduce it in both languages against the existing corpus first.
2. Modify the smallest relevant module. For example, a memo builder change belongs in both anchor modules. Test UTF-8 byte limits, rejected separators and parsing of foreign memos separately.
3. Expose new public APIs via `ts/src/index.ts` or `dart/openreceipt/lib/openreceipt.dart`. Import through those entry points in tests to catch missing exports. For a TypeScript-only provider implement ReceiptStorage, inject fetch and test returned references, retrieval and HTTP failures without a live account.
4. Compare existing receipt bytes and CIDs. If a proposed change would alter them, stop and resolve compatibility and schema versioning before changing expected values. Follow the [fixture procedure](features/conformance.md) for an authorized protocol revision.
5. Update examples, feature notes and changelog as appropriate. Run the [local gates](setup-and-commands.md) and inspect the final diff.
