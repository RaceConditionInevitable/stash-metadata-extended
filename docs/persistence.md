# Storage and recovery

| Data | Authority | Write boundary |
|---|---|---|
| Scene document and projections | Stash `smx.scene.v1` and native links | One reviewed [scene update](synchronization.md#m3-caller-contract), 256 KiB document limit |
| Tag definitions and memberships | Stash `smx.tag.v1` | Partial custom-field update with definition revision checks |
| Global character extension | Optional Stash `smx.performer.v1` | Version 1, instance ID, native performer ID and revision. Reviewed partial update or explicit removal; no extension is written to initialize untouched performers. |
| Categories, pending batches and PNGs | [On-demand helper](../plugin/taxonomy.py), separate `config/smx-taxonomy.sqlite` | Revision-checked registry, 2,000,000 UTF-8 bytes including pending operations. Images stored separately. |
| Saved contextual searches | On-demand helper, row 2 of the registry | Independent version and atomic revision comparison. Verified across restart in M9. |
| Rules, profiles and questions | On-demand helper, row 3 of the registry | Independent version and atomic revision comparison. Validate references and compatibility before commit. Verified across restart in M10. |
| Songs and recordings | On-demand helper, row 4 of the registry | Independent revision and atomic comparison, 2,000,000 UTF-8 bytes. PNG artwork stored by content hash. Scene-local usages use the scene document. |
| Tagging queue | On-demand helper, row 5 of the registry | Independent version and atomic revision comparison, up to 20,000 ordered scene IDs, a profile and a cursor within the 2,000,000-byte registry limit. |
| Instance preferences | On-demand helper, row 6 of the registry | Independent `{version:1,revision,values}` document with strict keys/enums/bounds, five unique dashboard sections and a 16 KiB UTF-8 cap. Validates before opening/creating storage and in `BEGIN IMMEDIATE`; malformed or future rows stay read-only. Reset commits defaults at the next revision; no delete/drop. Shared across browser contexts, not per-user. |
| Tab recovery drafts and local overrides | Browser (`sessionStorage`/`localStorage`) | Disposable. Recovery format v2 stores no performer profile copies; rehydrate from IDs in the draft. [Recovery checks](rules-and-questionnaires.md#m8-built-in-profiles) precede any new save preview. `smx.nav.expanded` and `smx.scene.split` are browser-only overrides separate from instance preferences; local reset removes only those two keys. |

Keep malformed or unknown document versions read-only. Reserve plugin settings for small, infrequent changes. Saved filters, shared rules/profiles, songs/recordings and instance preferences use the existing helper database and rows 1–6; no second settings store, schema migration or native config edit. Songs, recordings and artwork use the same helper database and content-addressed artwork store. Never hide registry records in native descriptive fields or genre relationships.

The performer extension currently defines the storage envelope only. A performer creation requested in SMX records a separate `smx.performer.creation.v1` receipt in that mutation so an interrupted request can be looked up by exact value. Native profile data and portrait stay in Stash. Native performer object exports can carry the namespaced fields; verify instance and performer ID after import. A cross-instance native object import is not an SMX identity remap. Keep the matching Stash database, blobs and SMX registry together for recovery.

**Back up the complete stopped instance.** Native object exports can retain an asset ID without the image. Keep the helper database, blobs, Stash database, media and configuration together. See [backup and recovery](dev-environment.md#backup-and-recovery) and [pending batches](dev-environment.md#m4-browser-and-storage-checks).

## M1 results on Windows x64, 17 December 2026

The tested server was the official v0.32.1 build 297623e8a. Both appSchema and databaseSchema returned 86. SHA-256 of the introspected schema rendered by GraphQL 16.15.0 without descriptions was `a11f38d2ef5f74e22161f6daabd28bbec9df3b50f2885b57a6656ad1b07e5a22`. The [operation document](../src/adapters/stash/probe.graphql) contains all M1 selections and variable types. Each run introspects the owned process, validates the operations and compares code generation output with [generated.ts](../src/adapters/stash/generated.ts) before seeding. The [adapter](../src/adapters/stash/probe.ts) uses generated input types and Zod response checks. Its schema version 1 document is a test envelope only.

### Capability matrix

| Capability | Result | Observed behavior and boundary |
|---|---|---|
| Scene and tag fields | Supported | findScene and findTag returned custom_fields maps. sceneUpdate and tagUpdate accepted serialized JSON strings at smx.scene.v1 and smx.tag.v1. Both rejected nested objects with HTTP 200 and GraphQL errors about unsupported map values. |
| Partial, full and removal | Supported | CustomFieldsInput.partial preserved a sentinel. remove deleted just the selected key. full dropped the omitted sentinel on both entity types. Avoid full for ordinary edits. |
| Filtering | Supported for exact strings | findScenes and findTags with custom_fields, field, EQUALS and a single value matched the intended ID and zero records of the other kind. The test read at most five matches per type. Nested document predicates and equivalence across JSON encodings are unproven. |
| Size | Measured lower bound | Each field and configurePlugin accepted and returned ASCII payloads of 1,024, 65,536 and 262,144 bytes. No hard ceiling or safe concurrent throughput established. A 210-item synthetic registry serialized to 30,463 bytes. |
| Errors and invalid data | Supported | The adapter rejects non-200 responses, GraphQL errors even alongside data, wrong build/schema and missing entities. Malformed JSON and version 2 were kept unchanged on the server and classified read-only. |
| Native tag projection | Supported as a primitive | Read existing tag IDs, appended one synthetic ID through sceneUpdate.tag_ids, then compared both IDs, title, performers, tag name, description and unrelated fields. No removal or ownership policy was implemented. |
| Conditional native writes | Unsupported in tested inputs | SceneUpdateInput and TagUpdateInput expose no expected revision. The probe simulated two editors sharing one starting value. A reread saw the first change, yet a deliberately stale second write succeeded and won. Reread, reject visible conflicts and verify after writing. A race remains between read and write. |
| Plugin config | Supported with replacement semantics | configuration.plugins(include) and configurePlugin round-tripped serialized registry data. Omitting the sentinel removed it. A stale second settings map won. Explicit JSON export and reapplication restored the original map. The launcher now retains plugins.settings.smx across restarts. |
| Native object ZIP | Supported for the two records | exportObjects returned a download. Inspected both JSON entries in memory, removed both namespaced fields through authenticated mutations, and submitted the same ZIP via multipart importObjects with OVERWRITE and IGNORE for missing references. findJob finished and both field maps matched exactly. These overwrite settings are for disposable tests only. |
| Queued tasks | Supported as jobs | runPluginTask returned a job ID. findJob reported FINISHED. It does not provide the request-specific registry response used here. |
| Synchronous helper | Supported in the lab | runPluginOperation passed args and returned the raw plugin output as JSON. The test wrote and removed a fixed permission probe in the plugin directory. One measured ping took 91 ms including startup and transport. Invalid requests returned HTTP 200 with GraphQL errors. |
| Registry concurrency | Supported inside the helper | Two concurrent requests at revision zero used BEGIN IMMEDIATE on a separate helper-owned SQLite file. Exactly one succeeded and one reported conflict. The registry and image were exported through read, changed, reimported and verified at revision four. This transaction cannot also cover a Stash mutation. |
| Durable restore | Supported | Reread fields, sentinels, native tags, config, helper registry, PNG and SHA-256 after restart and again after restoring all stopped data directories from a snapshot. The object ZIP alone is insufficient for config and helper state. |
| Plugin assets and authorization | Supported for reads | The standard plugin served the shell. The protected operation returned HTTP 401 before login. After login the browser decoded a known 1×1 PNG from the operation response. The pinned plugin asset handler exposes GET. No general asset upload route was established. |
| Image inputs and frame capture | Limited | The helper accepts exactly one known PNG fixture, stores bytes outside config, and rejects SVG and path arguments. In Edge a same-origin HTML video using Scene.paths.stream was positioned at one second and drawn to canvas. PNG output was 320×180 and 1,954 bytes. Capture and fixed-image storage were separate probes. No native thumbnail write. |

### Conditional native writes and lost edits

[One editing tab per scene](decisions.md#approved-m1-editing-assumption) is supported. The [live probe](../tests/m1/live.ts) simulated two editors starting from the same scene or tag document. After A saved, the adapter detected drift. B deliberately bypassed that warning and Stash accepted the stale replacement. A partial update preserves other keys but replaces the entire string at the selected key. Neither a schema version nor a local edit counter enforces a server-side lock.

| Timing | Consequence |
|---|---|
| A saves before B’s final read | B detects drift and keeps the draft for reconciliation. |
| A saves after B’s final read but before B’s write | B can overwrite A. B’s verification read can still match B’s intended result exactly. The lost edit may be invisible to B. |
| A saves after B’s write but before B’s verification read | B can detect a mismatch. Automatically retrying or rolling back could overwrite A again. |

The same risk applies to stale native tag lists and whole settings maps. M1 tested an additive tag change on a stable list. A background plugin can still race a single editor. SMX [rereads and verifies](synchronization.md#save-protocol) each save. The helper serializes its own revisions only. It cannot lock native writes or roll back a combined operation.

### Image inputs and frame capture

M1 ran two separate experiments. The [test helper](../tests/m1/helper.py) accepted one fixed PNG. The [browser probe](../tests/m1/browser.ts) discarded the captured frame. The test reader allowed 128 base64 characters while the captured PNG required 2,608. Neither this fixture limit nor the field-size measurements establish a general image upload limit.

M4 added [artwork validation](dev-environment.md#artwork-and-catalog-mappings), restricted SVG handling and still PNG normalization. Artwork is optional. Only asset IDs cross the storage boundary as references. Browser input cannot specify a filesystem path. M5 verified end-to-end frame persistence below.

### Boundaries

The M1 test manifest ran an isolated Python 3.12 process with fixed inputs and a disposable `config/m1-probe.sqlite`. Keep that probe separate from the development plugin. Production distribution still requires verification of runtime packaging, permissions, durable paths across upgrades, size limits, partial-write recovery, orphan handling and migration compatibility. No helper accesses the Stash database directly.

## M5 scene edits and reference frames

The M5 Linux probe tested capture and storage together. The browser paused a synthetic Stash stream, normalized a 320×180 frame to PNG using the existing M4 image pipeline and previewed the draft locally. After confirmation, the helper stored the PNG under its SHA-256 asset ID. The browser read and compared the exact bytes before writing the scene reference. Reopening the appearance after restart and restoring the stopped backup recovered the image and original dimensions. The native cover stayed byte-identical. An unauthenticated operation was rejected on the password-protected lab.

The scene stores IDs and timestamps in `smx.scene.v1`. Its file ID identifies the timebase. Capture records the player's current time and displayed pixels. This does not guarantee frame accuracy across codecs or file replacements. When browser origin restrictions, transcoding or seeking prevent capture, a timestamp can stand alone. Media replacement can change its meaning. The verified development limit for a scene document is 256 KiB. See [the editor guide](dev-environment.md#m5-scene-editing-and-local-characters).

The first extended save can initialize the shared instance ID through the revision-checked M4 registry. Native-only edits send only changed native fields when there is no document or projection change. A combined edit uses one M3 scene update with partial custom fields and changed links. The registry, immutable artwork and scene update are separate operations. A conflict can leave an initialized registry or unreferenced PNG. Do not delete assets automatically. Keep the helper database with the Stash database and blobs. Continue using one editor per scene.
