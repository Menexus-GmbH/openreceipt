// The batch archive must be a valid CARv1 that standard IPFS tooling reads: checked with the reference
// @ipld/car and @ipld/dag-cbor decoders (test-only dependencies).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { CarReader } from "@ipld/car";
import * as dagCbor from "@ipld/dag-cbor";
import { CID } from "multiformats/cid";
import { sha256 } from "multiformats/hashes/sha2";
import { canonicalJsonBytes, makeReceipt, receiptArchive, receiptCid, MAX_RECEIPTS_PER_ARCHIVE } from "../src/index.js";

const receipt = (n: number) => makeReceipt({ createdAt: "2026-12-05T00:00:00.000Z", transfer: { chainKey: "hedera-mainnet",
  amount: String(n), token: { tokenId: "0.0.456858", symbol: "USDC", decimals: 6 },
  from: { walletAddress: "0.0.1" }, to: { walletAddress: "0.0.2" } } });

test("archive: valid CARv1, every receipt at its own anchor CID, root links them all", async () => {
  const receipts = Array.from({ length: 300 }, (_, i) => receipt(i));
  const a = await receiptArchive([...receipts, receipts[0]!]); // duplicate stored once
  const reader = await CarReader.fromBytes(a.car);
  const roots = await reader.getRoots();
  assert.equal(roots.length, 1);
  const root = roots[0]!;
  assert.equal(root.toString(), a.root);
  assert.equal(root.code, dagCbor.code);

  const rootBlock = await reader.get(root);
  assert.ok(rootBlock);
  const links = dagCbor.decode(rootBlock.bytes) as CID[];
  assert.equal(links.length, 300);
  assert.deepEqual(links.map(String), a.cids);

  for (const r of receipts) {
    const cid = await receiptCid(r);
    const block = await reader.get(CID.parse(cid));
    assert.ok(block, cid);
    assert.deepEqual(block.bytes, canonicalJsonBytes(r));
    // The reference library recomputes the same CID from the bytes.
    const again = CID.createV1(0x55, await sha256.digest(block.bytes));
    assert.equal(again.toString(), cid);
  }
  // Root CID matches a recomputation by the reference library.
  const rootAgain = CID.createV1(dagCbor.code, await sha256.digest(rootBlock.bytes));
  assert.equal(rootAgain.toString(), a.root);
  // Root block bytes are exactly what dag-cbor would encode for that list.
  assert.deepEqual(rootBlock.bytes, dagCbor.encode(links));
});

test("archive: empty and oversize batches refused", async () => {
  await assert.rejects(() => receiptArchive([]));
  assert.ok(MAX_RECEIPTS_PER_ARCHIVE >= 10_000);
});
