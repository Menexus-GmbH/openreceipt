# Project overview

OpenReceipt is an MIT-licensed pair of libraries for payment integrations. A wallet or issuer builds a JSON description of one transfer and puts its content identifier (CID) in the transaction memo. A recipient who retains the JSON and transaction reference can later check the content against a successful transaction, even if the original storage provider disappears.

| Consumer | Package at this revision | Capabilities |
|---|---|---|
| Browser or Node application | `@menexus-gmbh/openreceipt` 0.2.0 | Reference TypeScript implementation, optional storage and CAR packing |
| Dart or Flutter application | `openreceipt` 0.2.0 | Same core protocol and Hedera checks, caller supplies HTTP |

The [specification](../SPEC.md) is draft v1. The [changelog](../CHANGELOG.md) records the package rename and preservation of existing CIDs. Package versions and schema versions evolve separately. Dart publishing is disabled in `dart/openreceipt/pubspec.yaml`. Registry availability is unverified.

For a local integration use the npm ESM entry `@menexus-gmbh/openreceipt` after building, or point a Dart path dependency at `dart/openreceipt` and import `package:openreceipt/openreceipt.dart`. See the [package setup](setup-and-commands.md).

The integrating application owns the wallet, transaction submission, confirmation, receipt delivery and any UI. Keep an independent way to find the transaction. The libraries take its ID as input and provide no reverse index from CID. A public hash alone cannot recover lost JSON.
