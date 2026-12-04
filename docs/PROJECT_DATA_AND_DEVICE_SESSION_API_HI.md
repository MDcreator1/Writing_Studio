# Project data और device-session API

यह अपडेट text की rich formatting के लिए कोई नया persistence format नहीं जोड़ता। Plain-text paragraph model पहले जैसा है। मौजूदा document display settings सुरक्षित रहती हैं।

## सेव होने वाला अतिरिक्त डेटा

- Editor और Advanced Settings: developer limits, deep-scan scope, snapshot scope, import/promote defaults और naming prefixes, quick-setting pins, explanation language, smart copy/paste preferences और workflow conclusions।
- Folder project में `Project_Editor_Settings.json`; Database में `project-settings` record का `payload.id = "editor-advanced"`। Credentials, account tokens और directory handles इस snapshot में शामिल नहीं होते।
- Trash: document का `kind = "trash"`, plain-text paragraphs, notes, document settings और deletion metadata। Restore उसी document ID को `draft` करता है। Permanent delete एक tombstone बनाता है; पुराने backups/operation history का physical purge नहीं करता।
- Temporary chapter edit: `kind = "recovery"`, source document ID, source-text signature और document settings। Linked folder में `Temp_Chapter_Draft.json` तथा `Edited_Chapter/`।

पुराने folders खोलने पर missing settings file वर्तमान preferences से बनती है। पुरानी sync journal की text-only baselines को बिना overwrite किए migrate किया जाता है। दोनों तरफ वास्तविक बदलाव होने पर conflict रहता है। Remote delete तभी local index से हटता है जब local copy unchanged हो; पुराना TXT recovery के लिए रहता है। Missing active chapters/drafts को deletion नहीं माना जाता। Missing previously synced Trash/recovery entries सुरक्षित revision check के साथ tombstone बनती हैं।

## Existing atomic write endpoint

Base: `/api/v1`. सभी project writes authentication, ownership, session fence और revision checks से गुजरते हैं।

`POST /projects/:projectId/operations`

```json
{
  "protocolVersion": 1,
  "operationId": "a-new-uuid-retain-for-identical-retry",
  "operations": [
    {
      "type": "document.patch",
      "id": "document-uuid",
      "baseRevision": 12,
      "kind": "trash",
      "settings": { "deletedAt": "2026-11-21T00:00:00Z" },
      "upserts": [],
      "deletedIds": []
    }
  ]
}
```

`settings` पूरा replacement object है; existing fields रखने के लिए पहले manifest से पढ़कर merge करें। Text edit के लिए paragraph `upserts`/`deletedIds` भेजें। Rich HTML भेजने का नया सिस्टम नहीं है।

Basic operations:

| Action | Operation |
| --- | --- |
| Document create | `document.create`, फिर उसी atomic batch में initial paragraph `document.patch` |
| Rename/settings/text edit | `document.patch` with current document `baseRevision` |
| Move to Trash / restore | `kind: "trash"` / `kind: "draft"`, और appropriate deletion metadata |
| Delete / undelete | `document.patch` with `deleted: true` / `false` |
| Metadata create/edit | `metadata.put`, UUID `id`, `kind`, `payload`, `baseRevision` (create के लिए 0) |
| Metadata delete/restore | Same `metadata.put` with `deleted: true` / `false`; preserve payload |
| Project information edit | `project.update` with project revision |
| Whole project delete | `POST /projects/:id/delete` with project `baseRevision` |
| Read | `GET /projects/:id/manifest` and `GET /documents/:id/paragraphs` |

`LmRemoteAdapter` helpers: `updateDocument(projectId,id,baseRevision,changes)`, `deleteDocument`, `restoreDocument`, `putMetadata(projectId,record)`, `deleteMetadata(projectId,record)`। Optional last argument `{operationId}` को identical retry के लिए रखें। Existing `apply` multi-record atomic changes और staged large uploads संभालता है।

Metadata kinds: `naming-category`, `naming-entry`, `fact`, `dictionary-rule`, `project-settings`, `note`, `news-article`। Payload का legacy `id` और storage record का UUID `id` अलग हो सकते हैं।

## एक समय में एक active device

Server schema **9** (`009_project_sessions.sql`) जरूरी है। Server startup/migration command existing data रखते हुए migration लागू करता है। नए editor में required session capability न मिलने पर पुराने server को update करने का message आता है।

`POST /projects/:id/session/:action`

| Action | Body | Result |
| --- | --- | --- |
| `acquire` | `sessionId` UUID, `deviceName` | `{acquired:true,sessionId}` या `{acquired:false,owner}` |
| `status` | `{}` | `{open,owner}` |
| `takeover` | नया `sessionId`, `deviceName` | नया owner; पुराने session के writes तुरंत rejected |
| `heartbeat` | अपना `sessionId` | Lease renew |
| `release` | अपना `sessionId` | अपना lease expire; दूसरे owner का lease प्रभावित नहीं |

`owner`: `deviceName`, `ipAddress`, `expiresAt`। IP socket connection से लिया जाता है; client-supplied IP पर भरोसा नहीं किया जाता। Reverse proxy होने पर socket IP proxy का हो सकता है। असली ownership random session ID से तय होती है, समान IP से नहीं।

Editor हर 15 seconds heartbeat करता है; lease 90 seconds का है। Browser crash/connection failure के बाद expiry पर नया owner acquire कर सकता है। दूसरे device पर takeover का स्पष्ट विकल्प उपलब्ध है; cancel कोई takeover नहीं करता।

Write requests पर `X-Project-Session: <sessionId>` जरूरी है जब उस project पर session fence मौजूद हो। Adapter इसे automatically जोड़ता है। `423 project_session_lost` पर पुरानी screen editing बंद करके notice दिखाती है। Current draft/article के pending text को local working store में रखने की कोशिश होती है; वह पुराने session से server पर overwrite नहीं होता।

Takeover और writes एक ही project-row lock के अंदर serialized हैं। Regular operations, staged upload commit और project deletion fenced हैं। Close/expiry के बाद भी fence row रहती है ताकि देर से आया पुराना save फिर valid न हो जाए। पुराने projects जिन पर कभी session नहीं बना, legacy API writes स्वीकार करते हैं; नए editor से पहला open उन्हें fence करता है।

`409 revision_conflict`: latest revision पढ़कर merge/review करें। `423 project_session_lost`: project फिर खोलें; पुराना payload blind retry करके दूसरे owner का data overwrite नहीं करें। Network failure में local working copy/pending batches सुरक्षित रखें।

## Verification

- `node --test tests/*.test.js`
- `cd server; node --test tests/*.test.js`

Tests में populated database migration, two-device acquire/cancel/takeover/release/expiry, stale ordinary/staged/delete writes, atomic rollback, metadata edit/delete/restore और linked settings/Trash/recovery upload-download शामिल हैं। User project के बजाय temporary in-memory database/folder fixtures उपयोग होते हैं।

# Account recents and project link modes

Apply server migrations through schema 11 before starting the updated server. Back up the database before deployment and run the existing migration command with its database configuration. Restart the API after migration.

- `GET /api/v1/workspace/recent-projects` returns the authenticated owner's seven recent cloud projects.
- `POST /api/v1/workspace/recent-projects` accepts `action: open`, `remove`, or `import`. Open/remove use a project `id`; import uses up to seven `projects` with `id`, `lastOpenedAt`, and optional `linked`. `preferLocal: true` prioritizes an explicitly migrated local history. Removal changes history only.
- `GET /api/v1/workspace/project-links` returns the owner's saved project link modes.
- `POST /api/v1/workspace/project-links` accepts `id` and boolean `cloudOnly`. `registerOnly: true` registers a previously unknown link without overriding an existing Cloud Only decision.
- Both APIs enforce workspace ownership. Deleted and blocked projects are excluded. Cloud Only overrides a stale recent cache's linked flag and prevents current folder synchronization from reactivating old link files.
- Folder disconnection clears saved browser associations and updates the cloud link mode. Removing the profile's workspace association preserves sign-in and individual project data.
- Account local-folder handles and paths remain browser-local. Cloud recent records contain project IDs, link flags and timestamps.
