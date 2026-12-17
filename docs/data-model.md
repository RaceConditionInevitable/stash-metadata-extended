# Domain model v1 — normative semantics

All native IDs are opaque strings scoped to a Stash instance. SMX entities/assignments use stable generated IDs (UUIDs recommended); fixtures use readable IDs. Catalog keys use original relative SVG paths, mapped explicitly to native tag IDs per instance. Never assume a display name is unique. All persisted documents versioned; reject unknown newer versions read-only, migrate older ones explicitly with backup and tests.

## Entities
| Type | Identity / scope | Notes |
|---|---|---|
| Scene | native scene ID | multiple files possible; time metadata uses explicit file ID/timebase when needed |
| Performer | native performer ID | global identity/general characteristics |
| Character | local ID within scene | optional performer ID, local label, identity status, optional gender/notes/reference images; one character may have several appearances |
| Appearance | local ID linked to character | label, optional time intervals, screenshots; default appearance created with new character |
| Song | global SMX ID | musical work, artist/title/aliases |
| Recording | global SMX ID linked to song | distinct recording, version/remix/cover, external IDs |
| Song usage | local ID within scene | optional recording reference, time intervals, source offset, speed/pitch and notes |

Unknown characters and song usages remain local, each distinct; identification links same local ID to global record, preserving assignments, timestamps, review state and references. No placeholder global Unknown records. Character count counts character IDs not appearances. If same performer genuinely represented by separate character identities, do not merge automatically. Deletion/merge must flag dangling references, offer explicit remapping/cleanup, never silently discard. Native performer links mirror confirmed character links plus preexisting/external links with ownership tracking (same conservative rules as tags).

## Assignment model
A tag definition may expose multiple **signatures**, each with named slots and optional time support; this permits scene-level Fighting (legacy/content) and relational Fighting with participants to share one tag. A signature determines allowed slot types, min/max (`null` = unlimited), duplicate policies, symmetry, repeatability, optional mutually exclusive assignment constraints. `slots` maps stable slot keys to arrays of typed references. Simple tags also use slots: scene target exactly 1; Glasses wearer appearance exactly 1. User can assign Glasses to several characters separately; cross-assignment exclusivity is separate from slot cardinality. Multiple events may share participants when repeatable, distinct intervals/IDs distinguish events. Do not deduplicate distinct repeatable events automatically; prevent accidental duplicate nonrepeatable facts by canonical key.

Example type outline (not final implementation):
```
EntityRef = {type: EntityType, id: string}
Slot = {id, label, allowedTypes[], min, max: number|null, ordered: boolean}
Signature = {id, slots[], allowSameEntityAcrossSlots, repeatable, intervalPolicy, perspectiveTemplates}
Assignment = {id, tagKey, signatureId, slots: Record<SlotId,EntityRef[]>, intervals?, origin, status}
```
Scope validation: local entities must belong to same scene; appearance belongs to its character; global records exist. No duplicate within a slot by default; disallow same entity across slots by default; if two appearances of same character in combat are not permitted, evaluate distinctness at character level per definition. Directional assignments preserve slot keys; symmetric unordered participant sets canonicalize stable ID order. A relationship may have named groups with variable cardinality (one protector, many protected). Template labels per slot e.g. `Defeats {defeated}` / `Defeated by {victor}`; resolve safely as text, validate references. Inverse view is projection, not a tag or second assignment. Edit/delete from either perspective updates same ID. Search by slot roles, not labels.

Intervals: optional, finite seconds, start >=0, end>start, within selected file duration when known, half-open [start,end); multiple disjoint ranges allowed; sort and normalize per policy. No interval means unknown timing/scene-wide assertion depending on explicit timing state, NOT proven overlap. Simultaneity requires overlapping known intervals or explicit whole-file semantics. Reference timestamp is not an interval. Keep timestamp tagging optional; advanced timeline editor deferred.

Review status: unreviewed, reviewed-unknown, not-applicable, answered; explicit negative facts distinct from no assignment. Draft proposals are not confirmed metadata and not flattened. Explicit exclusions stored in review/answer state with context, not by deleting unrelated tags. Record manual/derived/import/external provenance, schema version, revision and last projection.

Tag metadata extends native tag with catalog key (if mapped), description/image (native where supported), memberships, signatures, flags and definition revision. Changes to signature slot IDs require validated migration; labels may be renamed harmlessly. Unknown or invalid definition versions should surface diagnostics and block unsafe writes. Example JSON in fixtures/scene-example.json and fixtures/tag-definitions.json uses catalog keys, not live IDs.
