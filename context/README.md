# OpenReceipt agent guide

OpenReceipt has two libraries and one shared fixture corpus. Start at the repository root. Use the [package commands](setup-and-commands.md) here because the root README’s Development block changes directories between packages.

## First pass

1. Read the [overview](project-overview.md) and [workflow](ai-workflow-rules.md) to separate library behavior from caller responsibilities.
2. Pick one guide below. Find its source and tests in the [folder map](folder-structure.md), then check the [known discrepancies](progress-tracker.md).
3. For shared behavior, trace the [architecture](architecture-context.md) and [wire fields](data-model.md) against the [draft protocol](../SPEC.md). Follow the [change checklist](code-standards.md) and run both packages. Storage and CAR changes only need TypeScript checks unless they affect shared output.

## Choose a feature

| Task | Guide |
|---|---|
| Build a receipt or investigate different hashes | [Receipts and canonical JSON](features/receipts.md) |
| Encode a CID or fit a flow ID into a memo | [Anchors](features/anchors.md) |
| Interpret a proof or debug mirror lookups | [Verification](features/verification.md) |
| Retrieve a receipt or add a provider | [Storage](features/storage.md) |
| Batch receipts for IPFS | [CAR archives](features/archives.md) |
| Diagnose cross-language drift | [Conformance fixtures](features/conformance.md) |

For the scope, evidence and limits of the 2026-12-12 review, see the [file audit](REVIEW-2026-12-12.md). Source paths are repository-relative.
