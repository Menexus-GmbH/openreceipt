/// Memo anchors (SPEC.md §5): `<cid>` or `<flowId>:<cid>`, both within Hedera's 100-byte memo.
library;

import 'dart:convert';

import 'canonical.dart';
import 'cid.dart';
import 'receipt.dart';

/// Max memo bytes on Hedera. Other chains: adjust in your integration.
const maxMemoBytes = 100;

/// The receipt's anchor CID: what goes on chain.
String receiptCid(Receipt receipt) =>
    cidV1RawSha256(canonicalJsonBytes(receipt));

/// Plain memo: just the CID.
String memoForReceipt(Receipt receipt) => receiptCid(receipt);

/// Combined memo `<flowId>:<cid>` for flows whose memo already carries an id. Throws [ArgumentError] when
/// [flowId] contains ':' or the memo would exceed [maxMemoBytes].
String combinedMemo(String flowId, Receipt receipt) {
  if (flowId.contains(':')) throw ArgumentError('flowId must not contain ":"');
  final memo = '$flowId:${receiptCid(receipt)}';
  final length = utf8.encode(memo).length;
  if (length > maxMemoBytes) {
    throw ArgumentError(
      'Memo is $length bytes; max is $maxMemoBytes. Shorten flowId.',
    );
  }
  return memo;
}

/// What an on-chain memo carries. [cid] is null when the memo has no anchor.
typedef ParsedAnchor = ({String? flowId, String? cid, String raw});

/// Parses any memo; never throws, since memos in the wild contain anything.
ParsedAnchor parseAnchor(String memo) {
  final trimmed = memo.trim();
  if (looksLikeCid(trimmed)) return (flowId: null, cid: trimmed, raw: memo);
  final sep = trimmed.lastIndexOf(':');
  if (sep > 0) {
    final right = trimmed.substring(sep + 1);
    if (looksLikeCid(right)) {
      return (flowId: trimmed.substring(0, sep), cid: right, raw: memo);
    }
  }
  return (flowId: null, cid: null, raw: memo);
}
