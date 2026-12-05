// Regenerates the shared conformance corpus from the TypeScript reference implementation.
// Run after `npm ci --ignore-scripts && npm run build` in ts/: node fixtures/generate.mjs
// Every language package consumes these files directly; a change here is a protocol change.
import { writeFileSync } from "node:fs";
import { canonicalJsonString, cidV1RawSha256, makeReceipt, parseAnchor, receiptCid, combinedMemo }
  from "../ts/dist/src/index.js";

const dir = new URL(".", import.meta.url);
const save = (name, value) => writeFileSync(new URL(name, dir), JSON.stringify(value, null, 2) + "\n");

const canonicalInputs = [
  ["sorted keys, no whitespace", { b: 1, a: { d: true, c: "x" } }],
  ["insertion order ignored", { z: { a: 2, b: 1 }, y: 2, x: 1 }],
  ["string escaping", { s: 'quo"te\né\\\t\b\f\r\u0001\u001f' }],
  ["slash not escaped", { url: "a/b" }],
  ["supplementary-plane key sorts by UTF-16 units", { "": 1, "\u{1F600}": 2 }],
  ["U+FFFD vs U+1F600 vs U+E000", { "�": "r", "\u{1F600}": "e", "": "p" }],
  ["lone surrogate escaped", { s: "\uD800" }],
  ["nested arrays and null", { a: [1, null, false, "x", [], {}], b: null }],
  ["negative and max safe integers", { n: -42, m: 9007199254740991 }],
  ["non-ASCII text", { name: "काठमाडौं — Zürich ✓" }],
];
save("canonical.json", {
  valid: canonicalInputs.map(([name, input]) => ({ name, input, canonical: canonicalJsonString(input) })),
  invalid: [
    { name: "float rejected (amounts are strings)", input: { amount: 10.5 } },
    { name: "unsafe integer rejected", input: { n: 9007199254740993 } },
  ],
});

const cidInputs = [["empty", ""], ["abc (FIPS 180 vector)", "abc"], ["hello", "hello"], ["utf-8 text", "Grüße ✓"]];
const cids = [];
for (const [name, text] of cidInputs) {
  const bytes = new TextEncoder().encode(text);
  cids.push({ name, hex: Buffer.from(bytes).toString("hex"), cid: await cidV1RawSha256(bytes) });
}
save("cid.json", { cases: cids, notCids: ["intentabc", "bnotacid", "", "Bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"] });

const base = {
  createdAt: "2026-07-31T10:00:00.000Z",
  transfer: { chainKey: "hedera-mainnet", amount: "10.5", note: "Invoice #123",
    token: { tokenId: "0.0.456858", symbol: "USDC", decimals: 6 },
    from: { walletAddress: "0.0.111222", displayName: "Alice" }, to: { walletAddress: "0.0.333444", displayName: "Bob" } },
};
const receiptInputs = [
  ["full receipt with context", { ...base, context: { intentId: "intentabc", credits: 1000 } }],
  ["no context, defaults filled", { createdAt: base.createdAt, transfer: { chainKey: "hedera-testnet", amount: "1",
    token: { tokenId: "", symbol: "HBAR", decimals: 8 }, from: { walletAddress: "0.0.1" }, to: { walletAddress: "0.0.2" } } }],
  ["unicode names and note", { ...base, transfer: { ...base.transfer, note: "Flat 4B — deposit ✓",
    from: { walletAddress: "0.0.111222", displayName: "राम" }, to: { walletAddress: "0x" + "ab".repeat(20), displayName: "Zoë" } } }],
];
const receipts = [];
for (const [name, input] of receiptInputs) {
  const receipt = makeReceipt(input);
  receipts.push({ name, input, receipt, canonical: canonicalJsonString(receipt), cid: await receiptCid(receipt) });
}
save("receipts.json", { cases: receipts });

const r0 = receipts[0].receipt, c0 = receipts[0].cid;
const memos = [
  { memo: c0 }, { memo: `  ${c0}  ` }, { memo: `intent42:${c0}` }, { memo: `a:b:${c0}` },
  { memo: "just a normal memo" }, { memo: "" }, { memo: "a:b:c" }, { memo: `:${c0}` },
].map(({ memo }) => { const p = parseAnchor(memo); return { memo, cid: p.cid ?? null, flowId: p.flowId ?? null }; });
const combined = [];
for (const flowId of ["intent42", "p0lCH1BFhCNND85yAgK1", "x".repeat(40)]) combined.push({ flowId, memo: await combinedMemo(flowId, r0) });
save("memos.json", { parse: memos, combined: { receipt: "full receipt with context", ok: combined, rejected: ["x".repeat(41), "a:b"] } });
console.log("fixtures written");
