/**
 * The receipt data model — schema `transfer_receipt.v1`.
 *
 * A receipt describes ONE settled value transfer. It is built BEFORE the
 * transaction is submitted (so its content CID can be anchored in the
 * transaction memo) and stored only AFTER the transaction succeeds.
 *
 * Field rules (see SPEC.md):
 *  - amounts are decimal STRINGS (never floats — floats don't canonicalize);
 *  - every field participates in canonical hashing, so a receipt is immutable
 *    once its CID has been anchored on-chain;
 *  - `context` carries flow-specific extras (e.g. a purchase intent id or
 *    credits granted) without schema changes.
 */

export interface ReceiptParty {
  walletAddress: string;
  displayName: string;
}

export interface ReceiptToken {
  /** Chain-native token id (`0.0.456858` on Hedera); empty for the native currency. */
  tokenId: string;
  symbol: string;
  decimals: number;
}

export interface ReceiptTransfer {
  /** Chain identifier, e.g. `hedera-mainnet`, `hedera-testnet`. */
  chainKey: string;
  /** Human-readable decimal amount as a string, e.g. `"10.5"`. */
  amount: string;
  /** Free-text note shown on the receipt (NOT the on-chain memo). */
  note: string;
  token: ReceiptToken;
  from: ReceiptParty;
  to: ReceiptParty;
}

/** Values allowed in `context` — JSON scalars only, so hashing stays canonical. */
export type ContextValue = string | number | boolean;

export interface Receipt {
  /** Schema identifier. Bump only with a spec revision. */
  schema: "transfer_receipt.v1";
  /**
   * ISO-8601 UTC creation time, supplied by the builder (never generated
   * implicitly — the same input must always hash to the same CID).
   */
  createdAt: string;
  transfer: ReceiptTransfer;
  /** Optional flow-specific context, e.g. `{ intentId: "...", credits: 1000 }`. */
  context?: Record<string, ContextValue>;
}

/** Convenience constructor that fills the schema tag and defaults. */
export function makeReceipt(input: {
  createdAt: string;
  transfer: {
    chainKey: string;
    amount: string;
    note?: string;
    token: ReceiptToken;
    from: { walletAddress: string; displayName?: string };
    to: { walletAddress: string; displayName?: string };
  };
  context?: Record<string, ContextValue>;
}): Receipt {
  return {
    schema: "transfer_receipt.v1",
    createdAt: input.createdAt,
    transfer: {
      chainKey: input.transfer.chainKey,
      amount: input.transfer.amount,
      note: input.transfer.note ?? "",
      token: input.transfer.token,
      from: {
        walletAddress: input.transfer.from.walletAddress,
        displayName: input.transfer.from.displayName ?? "",
      },
      to: {
        walletAddress: input.transfer.to.walletAddress,
        displayName: input.transfer.to.displayName ?? "",
      },
    },
    ...(input.context ? { context: input.context } : {}),
  };
}
