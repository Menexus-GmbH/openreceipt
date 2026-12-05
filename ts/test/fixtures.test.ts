// Runs the shared conformance corpus (../../fixtures) against the TypeScript implementation.
// The Dart package runs the same files; both must agree byte for byte.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { canonicalJsonString, cidV1RawSha256, combinedMemo, looksLikeCid, makeReceipt, parseAnchor, receiptCid }
  from "../src/index.js";

const load = (name: string) => JSON.parse(readFileSync(new URL(`../../../fixtures/${name}`, import.meta.url), "utf8"));

test("fixtures: canonical", () => {
  const f = load("canonical.json");
  for (const c of f.valid) assert.equal(canonicalJsonString(c.input), c.canonical, c.name);
  for (const c of f.invalid) assert.throws(() => canonicalJsonString(c.input), c.name);
});

test("fixtures: cid", async () => {
  const f = load("cid.json");
  for (const c of f.cases) assert.equal(await cidV1RawSha256(Buffer.from(c.hex, "hex")), c.cid, c.name);
  for (const s of f.notCids) assert.equal(looksLikeCid(s), false, s);
});

test("fixtures: receipts", async () => {
  for (const c of load("receipts.json").cases) {
    const r = makeReceipt(c.input);
    assert.deepEqual(r, c.receipt, c.name);
    assert.equal(canonicalJsonString(r), c.canonical, c.name);
    assert.equal(await receiptCid(r), c.cid, c.name);
  }
});

test("fixtures: memos", async () => {
  const f = load("memos.json");
  for (const c of f.parse) {
    const p = parseAnchor(c.memo);
    assert.equal(p.cid ?? null, c.cid, c.memo);
    assert.equal(p.flowId ?? null, c.flowId, c.memo);
  }
  const r = makeReceipt(load("receipts.json").cases.find((c: any) => c.name === f.combined.receipt).input);
  for (const c of f.combined.ok) assert.equal(await combinedMemo(c.flowId, r), c.memo);
  for (const id of f.combined.rejected) await assert.rejects(() => combinedMemo(id, r), id);
});
