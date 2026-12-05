/// Verification (SPEC.md §6): integrity (the receipt hashes to the memo anchor) and existence (the anchoring
/// transaction is on chain and succeeded). Storage is never trusted: tampered bytes fail the first check.
library;

import 'dart:convert';

import 'anchor.dart';
import 'receipt.dart';

class VerifyResult {
  const VerifyResult({
    required this.ok,
    required this.computedCid,
    this.anchoredCid,
    this.flowId,
    this.reason,
    this.transactionId,
    this.transactionResult,
    this.consensusTimestamp,
  });
  final bool ok;
  final String computedCid;
  final String? anchoredCid, flowId, reason;

  /// Set by [verifyReceiptOnHedera].
  final String? transactionId, transactionResult, consensusTimestamp;
}

/// Check 1 (integrity): does [receipt] hash to the anchor in [memo]? Plain and combined memos.
VerifyResult verifyReceiptAgainstMemo(Receipt receipt, String memo) {
  final computedCid = receiptCid(receipt);
  final anchor = parseAnchor(memo);
  if (anchor.cid == null) {
    return VerifyResult(
      ok: false,
      computedCid: computedCid,
      reason: 'Memo carries no receipt anchor',
    );
  }
  final ok = anchor.cid == computedCid;
  return VerifyResult(
    ok: ok,
    computedCid: computedCid,
    anchoredCid: anchor.cid,
    flowId: anchor.flowId,
    reason: ok ? null : 'Receipt content does not match on-chain anchor',
  );
}

/// HTTP GET returning status and body. Inject your client (package:http, dart:io, fetch); keeps this package
/// free of a network dependency and testable offline.
typedef MirrorGet = Future<({int status, String body})> Function(Uri url);

/// Checks 1 and 2 against a Hedera mirror node. [transactionId] is a mirror id (`0.0.x-sss-nnn`) or an EVM hash
/// (`0x` + 64 hex), resolved through the mirror's contract results.
Future<VerifyResult> verifyReceiptOnHedera(
  Receipt receipt,
  String transactionId, {
  required MirrorGet get,
  String mirrorBase = 'https://mainnet-public.mirrornode.hedera.com',
}) async {
  final computedCid = receiptCid(receipt);
  VerifyResult fail(String reason) => VerifyResult(
    ok: false,
    computedCid: computedCid,
    transactionId: transactionId,
    reason: reason,
  );

  var lookup = Uri.parse('$mirrorBase/api/v1/transactions/$transactionId');
  if (RegExp(r'^0x[0-9a-fA-F]{64}$').hasMatch(transactionId)) {
    final cr = await get(
      Uri.parse('$mirrorBase/api/v1/contracts/results/$transactionId'),
    );
    if (cr.status < 200 || cr.status > 299) {
      return fail(
        'Mirror node contract-result lookup returned HTTP ${cr.status}',
      );
    }
    final timestamp = (jsonDecode(cr.body) as Map)['timestamp'];
    if (timestamp is! String || timestamp.isEmpty) {
      return fail('Contract result carries no consensus timestamp');
    }
    lookup = Uri.parse('$mirrorBase/api/v1/transactions?timestamp=$timestamp');
  }
  final res = await get(lookup);
  if (res.status < 200 || res.status > 299) {
    return fail('Mirror node returned HTTP ${res.status}');
  }
  final txs = (jsonDecode(res.body) as Map)['transactions'];
  if (txs is! List || txs.isEmpty) {
    return fail('Transaction not found on mirror node');
  }
  final tx = txs.first as Map;
  final memoB64 = tx['memo_base64'];
  final memo = memoB64 is String && memoB64.isNotEmpty
      ? utf8.decode(base64.decode(memoB64))
      : '';
  final integrity = verifyReceiptAgainstMemo(receipt, memo);
  final result = tx['result'] as String?;
  final succeeded = result == 'SUCCESS';
  return VerifyResult(
    ok: integrity.ok && succeeded,
    computedCid: computedCid,
    anchoredCid: integrity.anchoredCid,
    flowId: integrity.flowId,
    reason: integrity.ok && !succeeded
        ? 'Anchoring transaction result is $result'
        : integrity.reason,
    transactionId: transactionId,
    transactionResult: result,
    consensusTimestamp: tx['consensus_timestamp'] as String?,
  );
}
