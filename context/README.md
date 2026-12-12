# OpenReceipt agent guide

Reviewed against commit `0979c5c` on 2026-12-12. Source paths below and throughout this guide start at the repository root. Markdown links resolve from each page.

## Read in order

1. [Project overview](project-overview.md) and [progress tracker](progress-tracker.md) explain scope, status and known discrepancies.
2. [Architecture](architecture-context.md) and [data model and APIs](data-model.md) trace a receipt from input to proof. Compare with the [draft protocol](../SPEC.md) before changing any bytes.
3. [Workflow rules](ai-workflow-rules.md), [code standards and golden path](code-standards.md) and [setup and commands](setup-and-commands.md) cover changes and checks.
4. Use the [folder map](folder-structure.md) to locate both implementations and their tests.

## Choose a feature

| Task | Guide |
|---|---|
| Build a receipt or investigate different hashes | [Receipts and canonical JSON](features/receipts.md) |
| Encode a CID or fit a flow ID into a memo | [Anchors](features/anchors.md) |
| Interpret a proof or debug mirror lookups | [Verification](features/verification.md) |
| Retrieve a receipt or add a provider | [Storage](features/storage.md) |
| Batch receipts for IPFS | [CAR archives](features/archives.md) |
| Diagnose cross-language drift | [Conformance fixtures](features/conformance.md) |
