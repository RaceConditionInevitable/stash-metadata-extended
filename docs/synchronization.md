# Synchronization — critical data integrity contract

Confirmed contextual assignments are authoritative within SMX. Native scene tags are a flat compatibility projection. Native tags alone do not prove which entity has a tag. Do not infer character facts from legacy flat tags. Native performer tags on global performer records are suggestions for appearances, not automatically copied facts. Likewise recording metadata is not evidence that an excerpt has that feature.

Maintain direct scene assignments, unclassified/external ownership, contextual assignments and rule-derived facts separately. `desiredNative = direct ∪ external ∪ confirmedContextualProjection ∪ approvedRuleProjection` mapped to native IDs. Only positive confirmed assignments contribute; drafts, explicit negatives and inferred display inverses do not. Global performer/song tags are not automatically projected merely because the entity is linked. A tag remains when any owner still requires it. Track provenance by stable assignment IDs and last verified native projection (plus native performer link projection). Legacy initial import treats all native tags as preserved direct/external, not contextual.

## Save protocol

1. Re-read the scene, exact native links, document revision, identity gender used in rules, and mappings. Verify instance and file identity. Compare the draft base, current state and last verified projection. Preserve external additions and flag external removals of owned links for review.
2. Validate the full draft and preview the three-way diff. Missing references, duplicate identified occurrences and unresolved ownership decisions prevent a scene commit. Unknown entities stay local. Never implicitly create or delete native tags or performers.
3. On explicit save, recheck state and update the SMX field and native links together. Preserve unrelated fields. Verify by reading back. Reconcile outside edits on the next read and export before bulk changes.

Stash v0.32.1 has no scene compare-and-swap. Use [one editor](decisions.md#approved-m1-editing-assumption). A local lock cannot coordinate browsers. Separate registry writes need a recoverable journal with operation IDs. See [persistence](persistence.md) for concurrency tests and recovery.

In the [scenarios](../fixtures/scenarios.json), two wearers project Glasses once. Removing either wearer leaves the tag. Removing both still preserves any legacy or direct ownership. The Defeat inverse adds no tag, and withdrawing a suggestion leaves manual facts intact. Negative filters require confirmed absence.

## M3 caller contract

Supply a version-checked Stash transport and a current instance-scoped catalog provider to `synchronizer`. The provider resolves the active scene, selected file, registry, definitions, explicit mappings and relevant performer IDs on each read. A failed lookup blocks the operation. Keep the snapshot returned by `read()` as the original base and edit a separate `openScene(base)` document. A confirmed derived assignment represents rule approval. Scene-only slots represent direct facts. Named external keys and unclassified native IDs remain separate from contextual facts.

Call `preview(base, draft, decisions)` and inspect the plan. It includes native drift since opening, three-way scene field changes, proposed owners, additions, removals, retained links and conflicts. A stale base requires review and a new preview against the current snapshot. Never automatically rebase. Discarding a preview cancels it. Only invoke its `save()` on explicit confirmation.

- `release-external` adopts a currently linked ID with a local owner. Release and last-owner removal are distinct operations. Adopting a native performer into the scene draft does not release independent native ownership.
- For an eligible link still attached after losing its final local owner, the plan stays non-committable until the user chooses `keep` or `remove`. Tag decisions show tag names and artwork, with the shared generated cover if no artwork is available. Keeping records flat external provenance; removing deletes only the association with this scene. A surviving direct, contextual, rule or independent external owner keeps the link. Ordinary assignment removal cannot release external ownership.
- `restore` repairs an externally removed local projection. To accept the removal, drop the local owners in the draft and select `accept-removal`.

The scene field contains the intended projection in the same mutation as the links. Treat it as a comparison baseline on load. Only a matching read-back verifies a save. On `inconsistent`, compare expected and observed state. On `unverified`, read again before reconciliation. Never automatically repeat a mutation. A matching read-back after a lost response returns `verified` with `recovered` set. Same-set outside intent and writes between the final read and mutation remain undetectable in general.

**Global profiles.** A verified performer update affects that global profile and never rewrites scene reviews. A new performer is reviewed and created before the user reviews the scene link. When a creation response is lost, resolve its exact `smx.performer.creation.v1` receipt on the native record. An uncertain request is not repeated automatically or resolved by a name match. The created performer can remain unlinked while a scene conflict is resolved. Stash does not provide an atomic transaction spanning performer and scene mutations.
