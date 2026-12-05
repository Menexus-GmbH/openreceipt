// Verification against a memo and against an injected (offline) Hedera mirror.
import 'dart:convert';

import 'package:openreceipt/openreceipt.dart';
import 'package:test/test.dart';

Receipt demo({String amount = '10.5'}) => makeReceipt(
  createdAt: '2026-07-31T10:00:00.000Z',
  chainKey: 'hedera-mainnet',
  amount: amount,
  note: 'Invoice #123',
  tokenId: '0.0.456858',
  symbol: 'USDC',
  decimals: 6,
  fromWallet: '0.0.111222',
  fromName: 'Alice',
  toWallet: '0.0.333444',
  toName: 'Bob',
  context: {'intentId': 'intentabc', 'credits': 1000},
);

MirrorGet mirror(
  Map<String, ({int status, Object body})> routes, [
  List<String>? calls,
]) => (url) async {
  calls?.add('$url');
  for (final e in routes.entries) {
    if ('$url'.contains(e.key)) {
      return (status: e.value.status, body: jsonEncode(e.value.body));
    }
  }
  return (status: 404, body: '{}');
};

String b64(String s) => base64.encode(utf8.encode(s));

void main() {
  test('matching receipt and memo pass; tampered receipt fails', () {
    final memo = memoForReceipt(demo());
    expect(verifyReceiptAgainstMemo(demo(), memo).ok, isTrue);
    final bad = verifyReceiptAgainstMemo(demo(amount: '999'), memo);
    expect(bad.ok, isFalse);
    expect(bad.reason, isNotNull);
  });

  test('combined memo verifies and exposes the flow id', () {
    final r = verifyReceiptAgainstMemo(
      demo(),
      combinedMemo('intent42', demo()),
    );
    expect(r.ok, isTrue);
    expect(r.flowId, 'intent42');
  });

  test('on Hedera: success', () async {
    final get = mirror({
      '/transactions/': (
        status: 200,
        body: {
          'transactions': [
            {
              'memo_base64': b64(combinedMemo('intent42', demo())),
              'result': 'SUCCESS',
              'consensus_timestamp': '1.2',
            },
          ],
        },
      ),
    });
    final r = await verifyReceiptOnHedera(demo(), '0.0.111-1-2', get: get);
    expect(r.ok, isTrue);
    expect(r.transactionResult, 'SUCCESS');
    expect(r.flowId, 'intent42');
  });

  test('on Hedera: a failed anchoring transaction fails', () async {
    final get = mirror({
      '/transactions/': (
        status: 200,
        body: {
          'transactions': [
            {
              'memo_base64': b64(memoForReceipt(demo())),
              'result': 'INSUFFICIENT_PAYER_BALANCE',
            },
          ],
        },
      ),
    });
    final r = await verifyReceiptOnHedera(demo(), '0.0.111-1-2', get: get);
    expect(r.ok, isFalse);
    expect(r.reason, contains('INSUFFICIENT_PAYER_BALANCE'));
  });

  test(
    'on Hedera: an EVM hash resolves through contract results; unknown hash fails closed',
    () async {
      final hash = '0x${'ab' * 32}';
      final calls = <String>[];
      final get = mirror({
        '/contracts/results/': (
          status: 200,
          body: {'timestamp': '1784969587.166450046'},
        ),
        '/transactions?timestamp=': (
          status: 200,
          body: {
            'transactions': [
              {'memo_base64': b64(memoForReceipt(demo())), 'result': 'SUCCESS'},
            ],
          },
        ),
      }, calls);
      expect((await verifyReceiptOnHedera(demo(), hash, get: get)).ok, isTrue);
      expect(calls.first, contains('/contracts/results/$hash'));
      expect(
        calls[1],
        contains('/transactions?timestamp=1784969587.166450046'),
      );
      final unknown = await verifyReceiptOnHedera(
        demo(),
        '0x${'cd' * 32}',
        get: mirror({}),
      );
      expect(unknown.ok, isFalse);
      expect(unknown.reason, contains('404'));
    },
  );
}
