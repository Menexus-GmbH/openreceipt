# Optional storage (TypeScript)

After confirmed success the caller can deliver JSON directly or use ReceiptStorage in `ts/src/storage.ts`. The asynchronous store method returns a StoredReceipt containing the local anchor cid, retrieval url and optional providerId. The asynchronous fetch method returns parsed JSON. Run [verification](verification.md) separately after retrieval.

| Adapter | Store | Fetch |
|---|---|---|
| InMemoryStorage | Map keyed by local CID containing canonical JSON text | Parse by CID, throw on miss. Data lasts only for this instance. |
| SelfHostedStorage | PUT canonical JSON to `{baseUrl}/{cid}` with optional async headers | GET ref.url without invoking the headers callback |
| PinataStorage | POST receipt and metadata to `https://api.pinata.cloud/pinning/pinJSONToIPFS` with caller JWT | GET ref.url built from gatewayBase and returned IpfsHash. Default base is `https://gateway.pinata.cloud/ipfs`. |

Both HTTP adapters accept fetchImpl and throw on non-OK responses. Both read directly from `ref.url` without comparing the response to `ref.cid`. Restrict retrieval to trusted URLs and validate parsed fields before use. Keep the Pinata JWT on a trusted server. The adapter sends it on POST only. A private backend requiring authenticated reads needs an appropriate client. Pinata's providerId can differ from the raw anchor CID. Keep both. Minimize identity data before any public pin.

The repository supplies no backend, Dart adapter or Arweave implementation. `ts/test/receipt_kit.test.ts:280` checks memory round-trip and anchor preservation. HTTP adapters lack dedicated tests. Use injected responses for new coverage.
