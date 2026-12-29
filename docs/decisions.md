# Decisions and scope

- **Deployment.** One standard Stash plugin with a separate same-origin UI and an on-demand helper. No fork, core patches, direct Stash database writes or always-running service. [Development](dev-environment.md) uses Python 3.12, uv, npm, synthetic fixtures and a pinned localhost instance. [Architecture](../ARCHITECTURE.md) documents the Svelte 5, TypeScript and Vite boundaries.
- **Identity.** Native performers are the canonical global characters. Unknown characters and song usages stay scene-local. Each scene has at most one identified occurrence per performer. Identification in place preserves local IDs, appearances and references. An explicit merge retains the existing occurrence and resolves conflicting evidence. [Named roles](data-model.md) support distinct signatures for scene and relationship uses of one tag. Inverse views derive from the same fact.
- **Organization.** The 177 original icons and descriptions remain intact. Catalog keys are relative SVG paths mapped explicitly to instance IDs. The seed taxonomy is optional. [Categories](categories.md) have artwork and descriptions, separate branch and leaf nodes, at least two levels on every tag path, one primary membership and optional secondary links. Native genre parents remain independent.
- **Editing.** Guided tagging is primary. Free-form corrections share its draft and [three-valued rules](rules-and-questionnaires.md). [Projection](synchronization.md) preserves external tags, legacy links and unrelated fields.
- **Generic interactive foundations.** M12A.6a adopted the simplified Bits UI Combobox implementation for `SearchChoice` with pinned `bits-ui@2.24.4` and reviewed peer/transitive licenses; see the [SearchChoice contract](search-choice.md). The measured ~37.1 kB gzip application JS cost is accepted. Bits UI is approved as a preferred foundation for suitable complex generic components, but not a blanket migration: native controls and SMX composites remain preferred, and further primitives are evaluated individually in M12A.6b.1 after M12A.6b CSS foundations.

## Approved M1 editing assumption

Use one editing tab per scene. Stash accepts stale field replacements. SMX rereads before writing, surfaces visible conflicts and verifies the result. Neither tab locking nor moving scene authority to the helper is part of the [storage design](persistence.md#conditional-native-writes-and-lost-edits).

## Open and deferred work

Production helper distribution, permissions and project licensing remain open. M13 requires version-specific Power Tagger and Tag Categories exports, duplicate-name mapping and rule compatibility checks before replacement. M14 requires a verified Analyzer schema and browser connection model. See [integration boundaries](migration-and-analyzer.md).

Deferred features include character–song relationships, advanced timeline editing, character groups and factions, reusable outfit and relationship presets, dedicated relationship exploration, anime and artist catalogs, song similarity and discovery, automatic character recognition, cloud recognition, a separate index service and administration or file-management redesign. Basic intervals, inverse labels, named slots and the song, recording and usage model remain in scope.
