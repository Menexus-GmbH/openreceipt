# Progress and open findings

## Recorded milestones

- 2026-12-05 — Repository history records the shared layout and Dart implementation, OpenReceipt 0.2.0 rename and TypeScript archive support. See `CHANGELOG.md` and commits `1ba0016`, `9a7d264`, `775207a` and `0979c5c`.
- 2026-12-12 — Reviewed the onboarding pack at `456fef9`. Both package suites passed in isolation. See the [review](REVIEW-2026-12-12.md) for versions, manual checks and limits.

## Open findings as of 2026-12-12

| Observation | Consequence or follow-up |
|---|---|
| Root README Development includes a root npm install and sequential directory changes. It reports 28 TypeScript tests. | Use the [package commands](setup-and-commands.md). Source declares 24 core, 4 fixture and 2 archive tests in TypeScript, plus 10 Dart tests. |
| Dart SDK minimum differs between manifest and lockfile. | Use the locked toolchain range for reproduction. Compatibility at the declared minimum is unverified. |
| SPEC §8 describes a builder-set timestamp and optional transfer.txId. Both builders require createdAt and omit txId. | Finalize the timestamp before hashing. Keep the transaction reference separate. |
| Both combined memo builders accept an empty flow ID. Both parsers reject the resulting anchor. | Use a plain memo when no ID exists. Add regression coverage before changing behavior. |
| SPEC §9 describes degraded verification. Both implementations require an anchor. | Integrations must handle issuer-only receipts separately. |
| `ts/src/car.ts` cites SPEC §7.1, absent from the draft. | Consult the [archive guide](features/archives.md) and interoperability tests. Add a real oversize case when revisiting batching. |
| No dedicated HTTP storage tests. Self-hosted headers apply only on PUT. | Confirm read authentication needs before extending the adapter. |

These findings document current behavior. They do not imply an approved roadmap.
