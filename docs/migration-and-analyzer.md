# Migration and AMV Analyzer integration

## Existing plugins (M13)

Migration targets Power Tagger and Tag Categories from [Pineapplestorm](https://github.com/pineapplestorm/pineapplestorm-stash-plugins/). Verify the installed version, export format, regex semantics and license on disposable copies. Test synthetic and version-specific fixtures first.

1. Read explicit exports in a read-only dry run. Map native tag IDs by instance, category names to stable IDs and compatible rules to the SMX AST. Report unsupported conditions, duplicates and conflicts.
2. Preview the conversion of flat categories to branch and leaf paths at least two levels deep, including secondary memberships. Preserve native IDs and genre parents. Legacy flat tags, including demographic tags, stay external until reconciled explicitly.
3. Back up Stash, the registry and assets. Export the plan, confirm each batch, use idempotency keys and verify results. Rollback must detect intervening changes. No automatic duplicate renaming, deletion, plugin disabling or uninstall. Replacement requires verified workflow parity. Classic Stash remains available.

## AMV Analyzer (M14)

The independent local Python project performs inference. SMX browsing and tagging work without it, cloud APIs or server-side models. Start with offline JSON exchange. Verify the actual contract before adopting this illustrative proposal:

```text
{schema_version, instance_id, scene_id, file_id, catalog_version, analysis_id,
 suggestions:[{catalog_key, score, score_type, scope_hint, interval?, evidence?, model_version?}],
 song_candidates?}
```

Reject stale or mismatched identities, revisions and fingerprints. Catalog keys are original SVG paths. Scores require evidence of calibration before interpretation as probabilities. Stage suggestions for review, preserve manual facts and require confirmation to link or create recordings. Audio alone cannot identify a character. Feedback export is optional.

Browser integration requires verified CORS, HTTPS and local network access, allowed origins and authentication. Never expose an unauthenticated service or forward credentials.
