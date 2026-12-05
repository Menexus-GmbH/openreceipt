import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  canonicalJsonBytes,
  canonicalJsonString,
  cidV1RawSha256,
  combinedMemo,
  decodeCidV1,
  InMemoryStorage,
  looksLikeCid,
  makeReceipt,
  memoForReceipt,
  parseAnchor,
  receiptCid,
  verifyReceiptAgainstMemo,
  verifyReceiptOnHedera,
  type Receipt,
} from "../src/index.js";

function demoReceipt(overrides?: Partial<{ amount: string; note: string }>): Receipt {
  return makeReceipt({
    createdAt: "2026-07-31T10:00:00.000Z",
    transfer: {
      chainKey: "hedera-mainnet",
      amount: overrides?.amount ?? "10.5",
      note: overrides?.note ?? "Invoice #123",
      token: { tokenId: "0.0.456858", symbol: "USDC", decimals: 6 },
      from: { walletAddress: "0.0.111222", displayName: "Alice" },
      to: { walletAddress: "0.0.333444", displayName: "Bob" },
    },
    context: { intentId: "intentabc", credits: 1000 },
  });
}

// ---------------------------------------------------------------- canonical

test("canonical: keys sorted, no whitespace, deterministic", () => {
  const a = canonicalJsonString({ b: 1, a: { d: true, c: "x" } });
  assert.equal(a, '{"a":{"c":"x","d":true},"b":1}');
});

test("canonical: key insertion order does not change output", () => {
  const one = canonicalJsonString({ x: 1, y: 2, z: { b: 1, a: 2 } });
  const two = canonicalJsonString({ z: { a: 2, b: 1 }, y: 2, x: 1 });
  assert.equal(one, two);
});

test("canonical: floats rejected (amounts must be strings)", () => {
  assert.throws(() => canonicalJsonString({ amount: 10.5 }));
});

test("canonical: string escaping matches JSON", () => {
  assert.equal(
    canonicalJsonString({ s: 'quo"te\né' }),
    '{"s":"quo\\"te\\né"}',
  );
});

// Conformance traps (Circle review F1): implementations in languages whose
// default sort is by CODE POINT (e.g. Python's sorted()) pass naive suites
// and silently diverge on supplementary-plane keys. SPEC §3 rule 1 is UTF-16
// code-unit order — these vectors enforce it.
test("canonical: F1 vector \u2014 supplementary-plane KEY sorts by UTF-16 units", () => {
  // U+1F600 = surrogate pair D83D DE00; U+E000 = private-use BMP char.
  // UTF-16 unit order:  D83D < E000  =>  U+1F600 key sorts FIRST.
  // Code-point order:   1F600 > E000 =>  U+1F600 would sort SECOND (WRONG --
  // this is what a plain Python sorted() produces).
  const out = canonicalJsonString({ "\uE000": 1, "\u{1F600}": 2 });
  assert.equal(out, '{"\u{1F600}":2,"\uE000":1}');
});

test("canonical: F1 vector \u2014 U+FFFD vs U+1F600 vs U+E000 full key-sort trap", () => {
  const out = canonicalJsonString({
    "\uFFFD": "r",
    "\u{1F600}": "e",
    "\uE000": "p",
  });
  // UTF-16 units: D83D (U+1F600) < E000 < FFFD
  assert.equal(out, '{"\u{1F600}":"e","\uE000":"p","\uFFFD":"r"}');
});

test("canonical: F1 vector — lone surrogate is \\u-escaped; output is valid UTF-8", () => {
  const out = canonicalJsonString({ s: "\uD800" });
  assert.equal(out, '{"s":"\\ud800"}'); // escaped, not raw
  // TextEncoder must not produce replacement garbage from the canonical form:
  const bytes = canonicalJsonBytes({ s: "\uD800" });
  const roundTrip = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  assert.equal(roundTrip, '{"s":"\\ud800"}');
});

test('canonical: F1 vector — "/" is NOT escaped', () => {
  assert.equal(canonicalJsonString({ url: "a/b" }), '{"url":"a/b"}');
});

// ---------------------------------------------------------------------- cid

test("cid: sha256 implementation matches known FIPS 180 vector", async () => {
  // sha256("abc") = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
  const cid = await cidV1RawSha256(new TextEncoder().encode("abc"));
  const bytes = decodeCidV1(cid);
  const digestHex = Array.from(bytes.slice(4))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  assert.equal(
    digestHex,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("cid: matches the known IPFS ecosystem vector (empty file)", async () => {
  // The raw CIDv1 of empty content, as produced by kubo/ipfs — proves our
  // encoding interoperates with the wider IPFS ecosystem.
  assert.equal(
    await cidV1RawSha256(new Uint8Array(0)),
    "bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku",
  );
});

test("cid: structure — 'b' prefix, 59 chars, decodes to v1/raw/sha2-256", async () => {
  const cid = await cidV1RawSha256(new TextEncoder().encode("hello"));
  assert.ok(cid.startsWith("b"));
  assert.equal(cid.length, 59);
  const bytes = decodeCidV1(cid); // throws if malformed
  assert.equal(bytes.length, 36);
  assert.ok(looksLikeCid(cid));
  assert.ok(!looksLikeCid("intentabc"));
  assert.ok(!looksLikeCid("bnotacid"));
});

test("cid: deterministic across identical receipts", async () => {
  assert.equal(await receiptCid(demoReceipt()), await receiptCid(demoReceipt()));
});

test("cid: changes when content changes", async () => {
  assert.notEqual(
    await receiptCid(demoReceipt()),
    await receiptCid(demoReceipt({ amount: "10.6" })),
  );
});

// ------------------------------------------------------------------- anchor

test("anchor: plain memo is the cid and fits Hedera's 100 bytes", async () => {
  const memo = await memoForReceipt(demoReceipt());
  assert.ok(looksLikeCid(memo));
  assert.ok(new TextEncoder().encode(memo).length <= 100);
});

test("anchor: combined memo round-trips and fits", async () => {
  const r = demoReceipt();
  const memo = await combinedMemo("p0lCH1BFhCNND85yAgK1", r);
  assert.ok(new TextEncoder().encode(memo).length <= 100);
  const parsed = parseAnchor(memo);
  assert.equal(parsed.flowId, "p0lCH1BFhCNND85yAgK1");
  assert.equal(parsed.cid, await receiptCid(r));
});

test("anchor: over-long flowId rejected; ':' in flowId rejected", async () => {
  await assert.rejects(() => combinedMemo("x".repeat(60), demoReceipt()));
  await assert.rejects(() => combinedMemo("a:b", demoReceipt()));
});

test("anchor: arbitrary memos parse as no-anchor, never throw", () => {
  assert.equal(parseAnchor("just a normal memo").cid, undefined);
  assert.equal(parseAnchor("").cid, undefined);
  assert.equal(parseAnchor("a:b:c").cid, undefined);
});

// ------------------------------------------------------------------- verify

test("verify: matching receipt+memo passes; tampered receipt fails", async () => {
  const r = demoReceipt();
  const memo = await memoForReceipt(r);
  assert.equal((await verifyReceiptAgainstMemo(r, memo)).ok, true);

  const tampered = demoReceipt({ amount: "999" });
  const bad = await verifyReceiptAgainstMemo(tampered, memo);
  assert.equal(bad.ok, false);
  assert.ok(bad.reason);
});

test("verify: combined memo verifies and exposes flowId", async () => {
  const r = demoReceipt();
  const memo = await combinedMemo("intent42", r);
  const result = await verifyReceiptAgainstMemo(r, memo);
  assert.equal(result.ok, true);
  assert.equal(result.flowId, "intent42");
});

test("verify: on-Hedera happy path via injected fetch (mock mirror)", async () => {
  const r = demoReceipt();
  const memo = await combinedMemo("intent42", r);
  const memoB64 = Buffer.from(memo, "utf8").toString("base64");
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        transactions: [
          {
            memo_base64: memoB64,
            result: "SUCCESS",
            consensus_timestamp: "1784969587.166450046",
          },
        ],
      }),
      { status: 200 },
    )) as typeof fetch;

  const result = await verifyReceiptOnHedera(r, "0.0.111-1-2", {
    fetchImpl: mockFetch,
  });
  assert.equal(result.ok, true);
  assert.equal(result.transactionResult, "SUCCESS");
  assert.equal(result.flowId, "intent42");
});

test("verify: on-Hedera fails when the anchoring tx did not succeed", async () => {
  const r = demoReceipt();
  const memo = await memoForReceipt(r);
  const memoB64 = Buffer.from(memo, "utf8").toString("base64");
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        transactions: [
          { memo_base64: memoB64, result: "INSUFFICIENT_PAYER_BALANCE" },
        ],
      }),
      { status: 200 },
    )) as typeof fetch;

  const result = await verifyReceiptOnHedera(r, "0.0.111-1-2", {
    fetchImpl: mockFetch,
  });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /INSUFFICIENT_PAYER_BALANCE/);
});

test("verify: F3 — accepts a 0x EVM hash and resolves it via contract-results", async () => {
  const r = demoReceipt();
  const memo = await memoForReceipt(r);
  const memoB64 = Buffer.from(memo, "utf8").toString("base64");
  const hash = "0x" + "ab".repeat(32);
  const calls: string[] = [];
  const mockFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("/contracts/results/")) {
      return new Response(JSON.stringify({ timestamp: "1784969587.166450046" }), {
        status: 200,
      });
    }
    if (url.includes("/transactions?timestamp=")) {
      return new Response(
        JSON.stringify({
          transactions: [{ memo_base64: memoB64, result: "SUCCESS" }],
        }),
        { status: 200 },
      );
    }
    return new Response("{}", { status: 404 });
  }) as typeof fetch;

  const result = await verifyReceiptOnHedera(r, hash, { fetchImpl: mockFetch });
  assert.equal(result.ok, true);
  assert.ok(calls[0]?.includes(`/contracts/results/${hash}`));
  assert.ok(calls[1]?.includes("/transactions?timestamp=1784969587.166450046"));
});

test("verify: F3 — unknown 0x hash fails closed", async () => {
  const mockFetch = (async () => new Response("{}", { status: 404 })) as typeof fetch;
  const result = await verifyReceiptOnHedera(demoReceipt(), "0x" + "cd".repeat(32), {
    fetchImpl: mockFetch,
  });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? "", /404/);
});

// ------------------------------------------------------------------ storage

test("storage: in-memory round-trip preserves the anchor", async () => {
  const storage = new InMemoryStorage();
  const r = demoReceipt();
  const stored = await storage.store(r);
  assert.equal(stored.cid, await receiptCid(r));

  const fetched = await storage.fetch(stored);
  const memo = await memoForReceipt(r);
  assert.equal((await verifyReceiptAgainstMemo(fetched, memo)).ok, true);
});
