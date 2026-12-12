# CARv1 archives (TypeScript)

Use receiptArchive in `ts/src/car.ts` to prepare a batch for one upload. The function returns a promise of ReceiptArchive containing root (DAG-CBOR CID), cids (ordered receipt anchors) and car (Uint8Array). The caller handles upload and pinning.

1. Canonicalize each document and key a map by its raw CID. Duplicate CIDs occupy one block in first-seen order.
2. Reject zero or more than 20,000 distinct entries after hashing. MAX_RECEIPTS_PER_ARCHIVE bounds root links. The implementation buffers the batch in memory and does not enforce an individual receipt size limit.
3. Encode ordered CID links with CBOR tag 42. Hash the root array with SHA-256 using codec 0x71. Changing order can change the root while preserving each raw receipt CID.
4. Write the CARv1 header, root block and raw blocks with length prefixes. Pin the root and retain individual receipt anchors for memo checks.

`ts/test/car.test.ts:15` independently reads the archive, checks 300 distinct entries plus a duplicate, recomputes CIDs and compares root bytes with reference encoders. The second test at line 47 checks empty input and a lower bound on the constant. Oversized input rejection lacks a direct test.
