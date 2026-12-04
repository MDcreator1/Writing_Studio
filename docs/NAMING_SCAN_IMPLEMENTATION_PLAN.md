# Naming scan implementation plan

Preserve chapter paths, cloud navigation, project permissions and authoritative naming writers.

1. Introduce a shared Unicode matcher for presence and occurrence counts.
2. Add scan policy controls to the existing Rendering Snapshots developer section. Defaults remain whole-story full scan. Select all, recent or explicit parts, drafts and scan purpose.
3. Filter source-reading jobs before accessing local files or database paragraphs. Capture document identity and reject structural changes.
4. For limited scans preserve outside-scope first appearances and global counts. Never replace global totals with partial totals. Skip unreadable documents.
5. Maintain derived per-document memory keyed by project and document identity, content hash and naming signature. Memory is optional and must fall back to direct matching. Store only derived evidence, never chapter text.
6. Rebuild only selected snapshots, retaining database hooks and serialized naming writes.
7. Verify full scan, limited scan, partial failures, project switching, Unicode aliases and database/local compatibility with regression tests.

No chapter-folder migration is part of this implementation.


## Implemented behavior

- Existing Rendering Snapshots section now exposes scan scope, recent part count, selected parts, draft inclusion and scan purpose.
- Entire-story/full remains the default. Limited scans preserve authoritative first-appearance records and global totals. Source repair requires a complete readable scope.
- Source reader filters jobs before accessing text and checks project/document topology across asynchronous work.
- Shared Unicode matcher is used for deep-scan presence and snapshot occurrence counts.
- Optional derived count memory uses content hashes and naming signatures. Local storage is Initial_Rendering/Naming_Scan_Memory.json. Database mode stores optional evidence in browser IndexedDB, keyed by origin and project ID. It rebuilds on another device rather than uploading derived memory to the server.
- No chapter paths are moved or rewritten. Existing database source readers and serialized authoritative writes are retained.
- Existing category visibility remains authoritative. The memory accelerates scan/snapshot matching rather than filtering the visible naming lists.
- Syntax checks and 95 frontend tests pass, including scope defaults, unchanged paths and Unicode overlap. Real browser/device and large-project performance remain unverified.


## End-to-end audit

Added Orphan names only policy. The existing orphan predicate selects candidates after authoritative naming hydration. Candidate IDs remain fixed for that run even after source attachment. Limited orphan repair can attach a matching scoped document, while unreadable scans preserve sources. Existing linked entries are excluded.

Cloud developer buttons now accept active database projects. Local snapshot-only actions explain their required storage mode. Policy input is normalized, selected scope requires a selected part, recent/selected controls follow the selected scope, and unassigned chapters can be included. Invalid optional count caches are discarded.

Execution regression tests cover orphan-only limited attachment, preservation of existing sources, unreadable source safety and counts-only behavior. Category-list filtering and cross-device derived-memory synchronization remain outside the implemented cache behavior. No production project scan or filesystem migration is run by these tests.
