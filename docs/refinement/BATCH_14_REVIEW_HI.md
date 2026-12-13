# बैच 14 — Server operations, admin और retry

Server के सभी storage entry points और पाँच batch operation types की source समीक्षा की। Embedded test run में **22/22 checks पास** हुए। Command `node --test server/tests/*.test.js` को child shell में live test DB URL हटाकर चलाया। नीचे नए edge cases source findings हैं। इनके लिए अलग fault injection या concurrent PostgreSQL run नहीं हुआ।

| Operation | Authorization और validation |
|---|---|
| Workspace, create, list | HTTP authenticated actor देता है। Create में UUID, type/language और nonblank title checks हैं। List में owner, deleted/blocked filtering और bounded pagination हैं। Admin list का wider scope स्पष्ट branch है। |
| Manifest, paragraphs, changes | Shared ownership check और HTTP blocked-project guard। Manifest shared lock में पढ़ता है। Paragraph reads में revision, anchor और bounded range checks हैं। Changes project-scoped cursor से पढ़ता है। |
| Receipt | Ownership के साथ operation UUID और receipt actor match चाहिए। |
| Delete | Owner row lock, session fence और revision check के बाद soft delete। |
| Apply | Project lock, ownership, session fence, payload budget, protocol और operation identity check। Change log, summaries और receipt transaction के भीतर हैं। |
| Project update, part put | Revision, title/type/language या part order/synopsis checks। Part deletion पर empty check caller के `requireEmpty` flag पर निर्भर है। |
| Document create, patch | Kind, UUID, document ownership, revisions, paragraph limits/order/separators और final chapter title uniqueness। Composite foreign key दूसरे project के part reference को रोकती है। |
| Metadata put | Kind allowlist, object payload, revision और News-only article check। Payload semantics पूरी तरह kind-specific schema से validate नहीं होतीं। |
| Sessions, staged begin/chunk/commit | Project ownership और upload actor binding। Session fence final apply पर लागू होता है। Staging declared size, chunk order/identity, checksum और operation UUID verify करती है। |
| Admin, links, recents | Admin routes session role माँगते हैं। Credential/status बदलाव संबंधित in-memory sessions हटाते हैं। Links/recents में owner और visibility filters हैं। Recents writes account-scoped lock और सात-entry cap रखते हैं। |

### B14-R3-01 — Project transfer के बाद link record में पुराना owner

`cloud-administration.js:26` workspace/membership बदलता है। Link record का owner वहाँ migrate नहीं होता। `project-links.js:4` list में वर्तमान workspace और link record के owner दोनों match चाहती है। Update upsert में conflict पर केवल mode/timestamp बदलते हैं, owner नहीं। नए owner का update सफल लौटने के बाद भी उसका link list से छिपा रह सकता है। Source finding। Transfer के बाद list, update, register-only और recents tagging के लिए एक संयुक्त fixture चाहिए।

### B14-R3-02 — Staged retry पहले से committed receipt तक पहुँचने से पहले fence पर रुक सकती है

`staging.js:57` में apply और committed marker अलग transactions हैं। `storage.js:94` apply के भीतर receipt lookup से पहले session fence जाँचता है। यदि apply commit के बाद marker fail हो और session बदल जाए, उसी पुराने session की retry पहले से सफल write के बावजूद रुक सकती है। सामान्य retry tests पास हैं। इस खास failure window में receipt lookup, revision एक बार बढ़ने और eventual chunk cleanup की अलग पुष्टि चाहिए। Writes के लिए session fence बनाए रखें।

### B14-R3-03 — कुछ validation DB constraints पर निर्भर है

Document part का same-project संबंध SQL foreign key से enforce होता है। गलत लेकिन syntactically valid reference sanitized conflict बन सकता है। `part.put` का optional `requireEmpty` और metadata payload का object check अधिक सीमित contracts हैं। इनके लिए caller expectations स्पष्ट करें और validation/status test जोड़ें। SQL rollback और constraints सुरक्षा की आवश्यक परत हैं।

### B14-R3-04 — Migration readiness और migration runner अलग checks करते हैं

001–011 में base storage, staged chunks, owner workspace backfill, stats, accounts, folder hints, external refs, moderation, sessions, recents और link modes हैं। Runner transaction और exclusive migration table lock में missing versions लगाता है तथा newer history रोकता है। Startup का max-version check बीच की missing entry नहीं पकड़ता, जैसा बैच 01 में दर्ज है। Migration 003 multiple legacy owners में ordered first owner चुनती है और ownerless projects के workspace को unset छोड़ सकती है। Fresh embedded migration suite पास है। Legacy snapshots, interrupted history और live PostgreSQL locking अलग जाँचें।

### B14-R1-01 — Compatibility और recovery paths बनाए रखें

Admin का project access resolve करने वाला route guard, blocked project की बैच 09 में सत्यापित रोक, owner filters, tombstones, receipts और committed upload headers अलग भूमिकाएँ निभाते हैं। इस बैच में code removal या fix लागू नहीं किया गया।
