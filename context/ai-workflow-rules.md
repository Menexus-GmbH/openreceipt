# Agent workflow

## Before editing

- Confirm the requested scope and inspect the working tree. Preserve unrelated edits.
- Read the relevant feature guide, implementation and tests. Use SPEC for intended behavior and source for shipped behavior. Flag disagreements explicitly.
- Determine whether a change affects persisted JSON, anchor text, mirror behavior or a package-only adapter. Check the [tracker](progress-tracker.md) for known gaps.

## While working

- Keep fixture expectations stable during debugging. Regenerating from a broken implementation can hide a regression.
- Use synthetic data and injected clients. Keep credentials and personal information out of examples, test recordings and logs. Public pins can persist indefinitely.
- Keep submissions, uploads and releases outside routine development checks. Do not treat a successful storage call or a matching memo alone as evidence of settlement.

## Before reporting completion

- For implementation changes run the relevant [package gates](setup-and-commands.md), both for shared behavior. Report failures and skipped checks explicitly.
- Review generated output, lockfiles, public exports and any fixture diff. State whether existing CIDs remain compatible.
- For documentation check links, paths, command working directories, manifest scripts and sensitive strings. Keep current discrepancies in the [tracker](progress-tracker.md) and dated reviews as snapshots. Link new feature guides from the [index](README.md).
