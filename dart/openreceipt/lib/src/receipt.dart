/// The receipt model, schema `transfer_receipt.v1` (SPEC.md §8): one settled transfer, built before the
/// transaction (so its CID can go in the memo) and stored only after it succeeds. Receipts are plain JSON maps,
/// exactly what is hashed; [makeReceipt] fills the schema tag and defaults like the TypeScript package.
library;

typedef Receipt = Map<String, Object?>;

const receiptSchema = 'transfer_receipt.v1';

/// One side of a transfer. [displayName] is optional and public once stored on IPFS: leave it empty unless the
/// person agreed to be named.
typedef ReceiptParty = ({String walletAddress, String displayName});

/// Builds a `transfer_receipt.v1`. [createdAt] is supplied by the caller (ISO-8601 UTC) so the same input always
/// hashes the same. [context] holds flow-specific extras; values must be strings, integers or booleans.
Receipt makeReceipt({
  required String createdAt,
  required String chainKey,
  required String amount,
  String note = '',
  required String tokenId,
  required String symbol,
  required int decimals,
  required String fromWallet,
  String fromName = '',
  required String toWallet,
  String toName = '',
  Map<String, Object>? context,
}) {
  if (context != null) {
    for (final v in context.values) {
      if (v is! String && v is! int && v is! bool) {
        throw ArgumentError(
          'context values must be strings, integers or booleans',
        );
      }
    }
  }
  return {
    'schema': receiptSchema,
    'createdAt': createdAt,
    'transfer': {
      'chainKey': chainKey,
      'amount': amount,
      'note': note,
      'token': {'tokenId': tokenId, 'symbol': symbol, 'decimals': decimals},
      'from': {'walletAddress': fromWallet, 'displayName': fromName},
      'to': {'walletAddress': toWallet, 'displayName': toName},
    },
    'context': ?context,
  };
}
