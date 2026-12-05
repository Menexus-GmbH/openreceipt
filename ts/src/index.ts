/**
 * OpenReceipt — on-chain-anchored transfer receipts.
 *
 * Flow (SPEC.md):
 *   1. Build the receipt (makeReceipt) BEFORE submitting the transaction.
 *   2. Anchor it: memo = memoForReceipt(r) or combinedMemo(flowId, r).
 *   3. Submit the transaction with that memo.
 *   4. Only on SUCCESS, store the JSON (any ReceiptStorage — or none:
 *      hand the JSON to the user; it stays verifiable forever).
 *   5. Verify anytime: verifyReceiptOnHedera(receipt, txId).
 */

export * from "./receipt.js";
export * from "./canonical.js";
export * from "./cid.js";
export * from "./anchor.js";
export * from "./verify.js";
export * from "./storage.js";
export * from "./car.js";
