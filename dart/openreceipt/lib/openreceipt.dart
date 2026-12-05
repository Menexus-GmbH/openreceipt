/// On-chain-anchored receipts: build a receipt, anchor its CID in the transaction memo, store the JSON anywhere,
/// verify it forever against the chain. Protocol: SPEC.md at the repository root.
library;

export 'src/anchor.dart';
export 'src/canonical.dart';
export 'src/cid.dart';
export 'src/receipt.dart';
export 'src/verify.dart';
