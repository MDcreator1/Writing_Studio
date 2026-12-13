# बैच 02 — Storage और settings

तिथि: 2026-12-10। Product code, settings और user data नहीं बदले। केवल audit script, evidence और यह रिपोर्ट जोड़ी गई। यह targeted deep review है; बड़े modules के सभी UI/helpers की समीक्षा पूरी नहीं मानी गई है।

## दायरा

गहराई से जाँचे paths: foundation में IndexedDB handle CRUD, file I/O delegation, manifest writer और draft metadata readers/writers; restore/autosave में folder restore, storage projections, save dispatch, blank-write guard, autosave serialization/baseline और chapter commit ordering; advanced settings में stored readers, numeric fallback, project formatting save, import/promote settings scope; working-copy binding/queue और local-folder adapter। `04a` में formatting precedence/keys और `04b` में active-target/recovery contracts के सीमित अंश पढ़े गए। Naming/library/CSS और पूरे working-store internals अगले batches में हैं।

[Evidence और source hashes](BATCH_02_EVIDENCE.json)। Reproduce: `node scripts/refinement-batch02.mjs`। यह VM में fake storage से isolated probes चलाता है; real browser IndexedDB, filesystem workspace या server नहीं छूता। Source slice probes पूरे browser lifecycle का प्रमाण नहीं हैं।

## Findings

### B02-R3-01 — failed draft metadata read पर rewrite

**पुष्ट; उच्च संभावित data risk।** `06a-project-storage-foundation.js:1347` के reader का catch सभी errors पर current `chapterDrafts` normalize करके `writeDraftsDataToProject()` बुलाता है। Mock SyntaxError और NotAllowedError, दोनों पर writer एक बार बुला। Corrupt metadata या temporary read failure में current array खाली/पुरानी हो और write सफल हो तो disk metadata replace हो सकती है; वास्तविक user data loss इस समीक्षा में नहीं हुआ/प्रमाणित नहीं है।

योजना: केवल genuine NotFoundError के लिए explicit initialization; malformed/permission/transient failures पर original सुरक्षित, actionable error/retry/export। Tests: missing, malformed, denied, temporary failure और existing metadata preservation। अभी fix नहीं।

### B02-R3-02 — handle deletion lifecycle अधूरा

**source-confirmed gap; मध्यम।** Foundation `deleteStoredDirectoryHandle:389` में `oncomplete/onerror` हैं, `onabort` और timeout नहीं। उसी module के read/save operations में दोनों guards मौजूद हैं। Abort-only या stalled transaction पर deletion promise pending रह सकती है; इसे await करने वाला workspace switch रुक सकता है। Real IndexedDB hang reproduce नहीं किया गया। योजना: common transaction lifecycle contract, abort/timeout/late completion checks; अन्य handles या files delete नहीं होने चाहिए।

### B02-R3-03 — numeric settings में null fallback को bypass करता है

**isolated probe से पुष्ट; निम्न/मध्यम।** `05a-editor-advanced-config.js:266` `Number(storedValue)` करता है। JSON `null` पर 0 मिलता है, fallback 20 नहीं; फिर schema min/max clamp होता है। Missing undefined पर fallback चलता है। Impact specific stored corrupt/legacy value और key bounds पर निर्भर है। योजना: absent/null/empty और intentional numeric zero अलग करें; schema defaults और existing zero-valued settings सुरक्षित रखें।

### B02-R3-04 — import/promote conclusion scope में identity collision संभव

**key construction पुष्ट; cross-workspace impact conditional।** `05aa-advanced-import-promote-settings.js:81` folder/name/title से identity बनाता है; workspace, stable project ID या account scope नहीं। Same-title fixture से `Same%20title` मिला। अलग workspaces/accounts के समान नाम वाले projects conclusion keys साझा कर सकते हैं। Plan: stable scoped identity अपनाने से पहले actual callers, project-data import/export और legacy key migration जाँचें; old conclusions को overwrite/delete न करें।

### B02-R3-05 — settings save atomic नहीं है

**source-confirmed ordering; मध्यम।** `05a-editor-advanced-config.js:1260` projectManifest formatting mutate/cache करता है; बाद में import/promote save, localStorage write और auto-scroll template validation होती है। बाद की failure/return से पहले कुछ settings लागू हो चुकी हो सकती हैं। Full UI failure reproduce नहीं हुआ। Plan: सभी panel values validate और next payload तैयार करने के बाद staged apply/persist; partial durable failure पर clear retry state। Global और per-project formatting का precedence preserve करें।

### B02-R3-06 — manifest disk/cache/runtime success boundaries अलग हैं

**source-confirmed behavior; investigation।** `writeProjectManifest:837` runtime manifest पहले बदलता है, फिर disk write/read-back, browser cache, project-data और rendering sync await करता है। Disk commit के बाद derived sync fail हो तो caller को overall failure मिल सकता है; write failure में runtime नया हो सकता है। इसका अर्थ automatic data loss नहीं है। Plan: durable commit, auxiliary sync और UI saved/dirty state की acknowledgements अलग परिभाषित करें; failures before/after write और retry test करें।

### B02-R2-01 — file writer fallback का cleanup contract अलग

**पुष्ट implementation difference।** `06f-local-folder-adapter.js:8` write/close failure पर abort करके original error rethrow करता है। Foundation `writeFileText:558` adapter उपलब्ध न होने पर direct write/close करता है, abort नहीं। Normal adapter path पहले से सुरक्षित है। Plan: fallback availability/load order सत्यापित करके shared contract; fallback केवल duplication देखकर न हटाएँ।

### B02-R2-02 — formatting/settings persistence की कई परतें

`04a` formatting normalizers, `05a` stored settings और project formatting overrides, manifest snapshot तथा project-data schedule मिलकर काम करते हैं। `lmEditorAdvancedStored()` project values को browser defaults पर प्राथमिकता देता है। यह intentional layering है, अपने आप duplicate defect नहीं। Plan: reader/writer/normalizer contract और key schema साझा करें; project overrides और browser preferences को एक global value में न मिलाएँ।

### B02-R1-01 — कोई सुरक्षित deletion नहीं

Legacy formatting aliases, legacy active-target keys, local file reference dispatch, adapter fallback, lazy-content blank-write guard और chapter recovery metadata मौजूदा compatibility/safety paths हैं। Keep। No removal approved।

## सुरक्षित व्यवहार जो मिला

- Manifest और draft metadata में read-back verification है; facts migration guard manifest overwrite से पहले चलता है।
- Autosave lock preflush से पहले लगता है; overlap होने पर rerun queue है; failed save dirty दिखाता है। Document switch के बीच identity ownership का full race audit अभी लंबित है।
- Blank write पर loaded/presented या explicit user edit/known-content checks हैं; empty string को blanket-valid न करें।
- Chapter commit path में chapter/naming write के बाद recovery file cleanup है; इसे reorder न करें। In-memory rollback/failure behavior की विस्तृत समीक्षा बाकी है।
- Working-copy stage explicit folder binding और stable identity माँगता है; serialized staging queue है। Cache-reset guard pending edits/unsaved metadata रोकता है; working-store database deletion guard मौजूद है। यह पूर्ण reset safety certification नहीं है।

## Storage/settings ownership matrix

| परत | ownership/reader-writer contract | संरक्षण |
|---|---|---|
| JSON/TXT project files | foundation/restore/autosave writers; repository/adapter I/O | durable content, metadata, legacy facts |
| IndexedDB project handles | foundation open/read/save/delete | permission/timeout पर original folder data न छुएँ |
| Working copy | editor-working-copy → working store; scope + project/document identity | pending edits cache नहीं हैं |
| Browser project projections | chapters/drafts/manifest snapshots और active-target keys | persisted file सफलता का विकल्प नहीं |
| Advanced browser settings | lm_editor_advanced_settings_v1; 05a reader/writer | zero/null/default, unknown keys और legacy aliases जाँचें |
| Project formatting | manifest.globalTextFormatting override | project setting को दूसरे project में न फैलाएँ |
| Import/promote defaults | module SETTINGS_KEY; conclusions अलग projectIdentity keys | scope collision/migration पहले हल करें |

## File/system documentation additions

यह scoped responsibility count है, पूरे बड़े module का final count नहीं।

| फ़ाइल | पहचानी जिम्मेदारियाँ | समीक्षा स्थिति |
|---|---|---|
| 06a-project-storage-foundation.js | handles; file dispatch; manifest; metadata; restore entry — 5 groups | partial: named I/O paths reviewed; बाकी helpers/loadLocalProject लंबित |
| 06b-workspace-restore-autosave.js | folder restore; browser projections; save dispatcher; autosave; commit — 5 groups | partial; story UI/import/delete flows बाकी |
| 04a-state-defaults-normalization.js | storage keys; formatting defaults/normalization — 2 scoped groups | partial |
| 04b-editor-document-state.js | active target; recovery; editor synchronization — 3 scoped groups | partial |
| 05a-editor-advanced-config.js | stored settings; panel validation/save; cache reset guards — 3 scoped groups | partial; full UI/reset lifecycle बाकी |
| 05aa-advanced-import-promote-settings.js | defaults/panel persistence; conclusion scope/legacy read — 2 groups | partial |
| 06f-local-folder-adapter.js | path validation; text/JSON I/O; remove/handles — 3 groups | full source reviewed |
| 06j-editor-working-copy.js | paragraph reconciliation; serialized staging; folder binding; reset guard — 4 groups | full source reviewed; real IDB validation बाकी |

## Verification

`node --test tests/project-handle-storage.test.js tests/project-startup-restore.test.js tests/storage-contracts.test.js tests/local-folder-adapter.test.js tests/editor-working-copy.test.js tests/storage-integration.test.js`: **14/14 pass**। कुछ test files अपने assertions एक entry के अंदर चलाते हैं; 14 Node test entries की संख्या है। Source-contract/mocked integration browser के real failure paths की जगह नहीं लेते।

कोई historical regression baseline comparison से सिद्ध नहीं हुआ। Findings को current source gaps/conditional risks के रूप में दर्ज किया गया है। No product patch applied। अगला batch library/tabs/session ownership; B02-R3-04 की scope जांच और autosave document-switch race वहाँ follow करें।
