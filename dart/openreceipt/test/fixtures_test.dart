// Runs the shared conformance corpus (../../fixtures) against the Dart implementation.
// The TypeScript package runs the same files; both must agree byte for byte.
import 'dart:convert';
import 'dart:io';

import 'package:openreceipt/openreceipt.dart';
import 'package:test/test.dart';

Map<String, dynamic> load(String name) =>
    jsonDecode(File('../../fixtures/$name').readAsStringSync())
        as Map<String, dynamic>;

List<int> hex(String s) => [
  for (var i = 0; i < s.length; i += 2)
    int.parse(s.substring(i, i + 2), radix: 16),
];

Receipt build(Map input) {
  final t = input['transfer'] as Map,
      token = t['token'] as Map,
      from = t['from'] as Map,
      to = t['to'] as Map;
  return makeReceipt(
    createdAt: input['createdAt'] as String,
    chainKey: t['chainKey'] as String,
    amount: t['amount'] as String,
    note: t['note'] as String? ?? '',
    tokenId: token['tokenId'] as String,
    symbol: token['symbol'] as String,
    decimals: token['decimals'] as int,
    fromWallet: from['walletAddress'] as String,
    fromName: from['displayName'] as String? ?? '',
    toWallet: to['walletAddress'] as String,
    toName: to['displayName'] as String? ?? '',
    context: (input['context'] as Map?)?.cast<String, Object>(),
  );
}

void main() {
  test('canonical', () {
    final f = load('canonical.json');
    for (final c in f['valid'] as List) {
      expect(
        canonicalJsonString(c['input']),
        c['canonical'],
        reason: c['name'] as String,
      );
    }
    for (final c in f['invalid'] as List) {
      expect(
        () => canonicalJsonString(c['input']),
        throwsArgumentError,
        reason: c['name'] as String,
      );
    }
  });

  test('canonical bytes are valid UTF-8 even for a lone surrogate', () {
    expect(utf8.decode(canonicalJsonBytes({'s': '\uD800'})), r'{"s":"\ud800"}');
  });

  test('cid', () {
    final f = load('cid.json');
    for (final c in f['cases'] as List) {
      expect(
        cidV1RawSha256(hex(c['hex'] as String)),
        c['cid'],
        reason: c['name'] as String,
      );
    }
    for (final s in f['notCids'] as List) {
      expect(looksLikeCid(s as String), isFalse, reason: s);
    }
  });

  test('receipts', () {
    for (final c in load('receipts.json')['cases'] as List) {
      final r = build(c['input'] as Map);
      expect(r, c['receipt'], reason: c['name'] as String);
      expect(
        canonicalJsonString(r),
        c['canonical'],
        reason: c['name'] as String,
      );
      expect(receiptCid(r), c['cid'], reason: c['name'] as String);
      // A receipt read back from storage as plain JSON hashes the same.
      expect(
        receiptCid(c['receipt'] as Map<String, dynamic>),
        c['cid'],
        reason: c['name'] as String,
      );
    }
  });

  test('memos', () {
    final f = load('memos.json');
    for (final c in f['parse'] as List) {
      final p = parseAnchor(c['memo'] as String);
      expect(p.cid, c['cid'], reason: c['memo'] as String);
      expect(p.flowId, c['flowId'], reason: c['memo'] as String);
    }
    final combined = f['combined'] as Map;
    final source = (load('receipts.json')['cases'] as List).firstWhere(
      (c) => c['name'] == combined['receipt'],
    );
    final r = build(source['input'] as Map);
    for (final c in combined['ok'] as List) {
      expect(combinedMemo(c['flowId'] as String, r), c['memo']);
    }
    for (final id in combined['rejected'] as List) {
      expect(
        () => combinedMemo(id, r),
        throwsArgumentError,
        reason: id as String,
      );
    }
  });
}
