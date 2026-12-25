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

Unknown characters and song usages remain local, each distinct; identification links same local ID to global record, preserving assignments, timestamps, review state and references while adopting the linked performer's display name and normalized gender when recorded. No placeholder global Unknown records. Character count counts character IDs not appearances. If same performer genuinely represented by separate character identities, do not merge automatically. Deletion/merge must flag dangling references, offer explicit remapping/cleanup, never silently discard. Native performer links mirror confirmed character links plus preexisting/external links with ownership tracking (same conservative rules as tags).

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

## M2 offline engine contract

Use [validateDomain](../src/core/validate.ts) for an in-memory scene and [readSceneField](../src/core/validate.ts) for a serialized scene field. Both accept the same explicit context. The caller supplies the active instance, scene, selected file, optional duration, valid performer IDs, a versioned song and recording registry and the relevant versioned definitions. The tests combine the two definition sets explicitly and leave the source files untouched. No matching by display name occurs.

A successful result carries a normalized copy of the scene and context. A failure carries diagnostics with a code, input path and detail. Keep the original value read-only on failure. Never substitute an empty document. Zod checks the shape before the reference and policy checks. A valid scene can be serialized with JSON.stringify for the M1 single-string boundary. The M1 probe envelope was experimental. The actual domain documents use schema_version 1 as in the supplied fixtures.

- A document without instanceId, such as the supplied scene fixture, is bound to the caller's explicit instance. A conflicting instance, scene, file or known duration fails. Local references resolve within this scene. The caller supplies stable IDs to newCharacter. It creates a default appearance as well. Linking a performer or recording retains the existing local ID. Validate the complete result before accepting edits.
- The [model](../src/core/model.ts) accepts the supplied unrevisioned definitions and assignments together. When either definition revision is specified, the assignment's definitionRevision must match the definition's revision. Renaming a label leaves slot identity intact. Slot renames require explicit migration.
- A [fact key](../src/core/relationships.ts) is local to one scene and includes the definition key, signature ID, role names and typed references. Unordered arrays are sorted deterministically. Ordered arrays retain input order. Changing only intervals does not turn a nonrepeatable fact into another fact. Repeatable events keep distinct assignment IDs even when the roles and timings match.
- Within a slot, allowDuplicates defaults to false. Across slots, allowSameEntityAcrossSlots defaults to false. Setting distinctBy to character compares appearances by their owning character for these checks. A slot can opt into an exclusiveGroup. Two confirmed assignments cannot occupy the same group for the same participant in this scene. This policy applies across the entire scene, independent of timing. Drafts do not reserve a group.
- Perspective templates accept role placeholders such as {victor} and {other:participants}. The latter omits the current subject. Render the returned labels as text. Each view retains the source assignment ID. No inverse assignment is created.
- [Timing](../src/core/time.ts) uses one selected file per document. Explicit states are unknown, ranges and whole-file. Omitted timing follows the fixture convention of unknown for empty intervals and ranges otherwise. Ranges on one record are sorted, must be disjoint and can touch. Different records can overlap. A required interval policy needs actual ranges. A forbidden policy allows only unknown timing. Unknown timing on either side yields unknown overlap, even against a whole-file assertion. A timestamp alone never establishes duration.
- Review identity is the question ID plus typed entity in this scene. Only answered reviews can record explicitNone or excludedTagKeys. Missing assignments and unknown identities imply no negative answers. Draft status, origin, external keys and the previous projection are data only. This engine performs no native synchronization.

Run the suite with npm.cmd test and the isolated core type check with node_modules/.bin/tsc.cmd -p tsconfig.core.json. The latter uses ES2022 without browser or Node ambient types.

## M12A.4 assignment definitions and language

Each signature keeps its own default `descriptionTemplate` and optional `roleDescriptions` keyed by slot ID. New templates use `{smx:tag}` and `{smx:role:<slot-id>}` for the full list in a named role. A perspective additionally supports `{smx:subject}` and `{smx:peers}` for the selected typed reference and its same-slot peers. A participant in two roles has two perspectives. Legacy `perspectiveTemplates` retain `{role}` and `{other:role}`; the latter removes the subject from the explicitly named role, even if it is another role. Neither form changes or adds an assignment.

When a requested role list or peer list is empty, the new sentence is inapplicable. Use an applicable role description, then legacy wording for that role, then the default description, then the tag and named-role summary. Unknown and malformed tokens block authoring saves. Names are rendered as text once. Optional or unset slots, unknown entities and different cardinalities share the same renderer.

`smx.tag.v1.revision` tracks the edit. `definitionRevision` is the assignment compatibility revision. Label and wording changes and backward-compatible extensions keep it. For a potentially breaking contract edit, SMX checks saved scene assignments and rule references before review and again before committing. A narrowing that still validates every affected scene keeps the compatibility revision. An incompatible change with affected assignments is blocked; when there are no affected assignments, the new incompatible contract advances the revision. Existing assignment documents are never rewritten as part of this operation. Existing paused drafts continue to use conservative snapshot conflict checks.
