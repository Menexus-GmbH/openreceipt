# Folder map

| Root-relative path | Role |
|---|---|
| `README.md`, `SPEC.md`, `CHANGELOG.md`, `LICENSE` | Integration examples, draft protocol, history and MIT terms |
| `ts/package.json`, `ts/package-lock.json`, `ts/tsconfig.json` | npm package, reproducible dependency graph and compiler options |
| `ts/README.md`, `ts/LICENSE`, `dart/openreceipt/LICENSE` | Package documentation and license copies. The npm README is separate from the root README. |
| `ts/src/index.ts` | Public ESM barrel for all seven modules |
| `dart/openreceipt/pubspec.yaml`, `dart/openreceipt/pubspec.lock`, `dart/openreceipt/analysis_options.yaml` | SDK constraints, resolved graph and recommended lints |
| `dart/openreceipt/lib/openreceipt.dart` | Public Dart library exporting five modules |
| `ts/src/`, `dart/openreceipt/lib/src/` | Matching module stems receipt, canonical, cid, anchor and verify. TypeScript adds storage and car. |
| `ts/test/`, `dart/openreceipt/test/` | Package tests, including direct readers of shared JSON |
| `fixtures/README.md`, `fixtures/generate.mjs` | Corpus inventory and reference generator |
| `context/` | Agent onboarding and feature notes |

Start in `ts/test/receipt_kit.test.ts` for core behavior and memory storage, `ts/test/car.test.ts` for archive interoperability and `dart/openreceipt/test/verify_test.dart` for Dart verification. The [fixture guide](features/conformance.md) identifies both corpus readers. Root `.gitignore` excludes dependency directories, compiler output and Dart tool state. The package-local `ts/.gitignore` excludes the spec copy made at packaging time. Edit the root spec.
