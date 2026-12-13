# बैच 03 — Library, tabs और session

तिथि: 2026-12-10। Product code/config, running app और user data नहीं बदले। केवल audit script/report/evidence/ledger बदले। [Snapshot hashes और probes](BATCH_03_EVIDENCE.json)। Reproduce: `node scripts/refinement-batch03.mjs`।

## समीक्षा सीमा

पूरी source समीक्षा: `06s-project-session.js`, `06w-project-tab-host.js`, `06x-project-tabs.js`। बड़े `06c-workspace-library-settings.js` में history read/write/locking, account recents sync, local-only context, external cache, recent pruning और library move/delete paths की गहरी समीक्षा हुई; पूरा module reviewed नहीं है। Backend lease expiry/ownership, profile token lifecycle और folder-sync internals अलग batch में हैं। Source review browser end-to-end verification नहीं है।

## Findings

### B03-R3-01 — move/delete guard sibling editor नहीं देखता

**Source-confirmed guard gap; उच्च conditional data risk।** `06c-workspace-library-settings.js:1066` की `manageLocalLibraryProject()` source folder की तुलना current realm के `projectDirectoryHandle` से करता है, और removal से पहले फिर यही check है। दूसरे retained iframe में वही folder खुला हो तो उस page की handle इस check में नहीं आती। User prompt अन्य tabs में project बंद रखने को कहता है; enforced host-wide guard नहीं मिला। Host records में अन्य handles मौजूद हैं। सामान्य UI से यह scenario destructive रूप में reproduce नहीं किया गया।

योजना: target folder के सभी retained/opening/closing tabs जाँचें; active/dirty/busy owner होने पर block या explicit safe close workflow। Unlinked folder के दूसरे browser window/process में खुले होने की सीमा अलग document करें। Copy verification अपने आप concurrent editor safety नहीं देती। Real user folder को deletion test के लिए प्रयोग नहीं करना।

### B03-R3-02 — malformed saved tabs startup तोड़ सकते हैं

**VM से पुष्ट; मध्यम।** `06w-project-tab-host.js:35` में `saved.tabs?.find(...)` से पहले array validation नहीं। Fixture `{base: currentPath, tabs:{}}` पर register में `saved.tabs?.find is not a function` मिला। प्रारंभिक skip-base calculation और restore में array guard है, register में समान guard नहीं। Normal persisted arrays काम करती हैं।

योजना: पढ़ते ही saved payload और प्रत्येक row validate करें; invalid cache पर usable base page fallback। Invalid cache को user project data की तरह न हटाएँ। Null rows, wrong active ID, stale URL और foreign-origin rows भी जाँचें।

### B03-R3-03 — borrowed lease heartbeat loss का immediate notification नहीं

**VM से पुष्ट; मध्यम।** `06s-project-session.js:24` existing lease borrow से पहले direct heartbeat await करता है। `project_session_lost` rejection caller तक जाती है, लेकिन regular heartbeat का listeners/stop/showLost वाला handling यहाँ reuse नहीं होता। Probe में original listener calls=0 और timer count=1 रहा। अगला scheduled heartbeat loss फिर detect कर सकता है; स्थायी silent loss का दावा नहीं।

योजना: explicit lease-loss transition एक जगह रखें; borrow, scheduled renewal और resume सभी वही transition बुलाएँ। Existing listeners को एक बार recovery capture का मौका दें, फिर write-disable/lease cleanup। Offline/network error को takeover loss न मानें।

### B03-R3-04 — local identity check open queue रोक सकता है

**Source-confirmed unbounded await; runtime hang अप्रमाणित।** Host `findLocal:42` native `handle.isSameEntry(other)` को सीधे await करता है। Local/cloud open serialization `queueOpen` में है; एक stalled identity check बाद के queued opens रोक सकता है। Library का `findOpenedProject` इसके विपरीत boundedProjectFolderRead उपयोग करता है।

योजना: bounded identity check और distinct permission/error behavior। Timeout को automatically “different folder” मानना duplicate writable editors खोल सकता है; safe failure/retry चाहिए। Slow native provider, closing record और alias reopen checks जोड़ें।

### B03-R3-05 — pending recents payload validation असमान

**Source-confirmed; निम्न/मध्यम।** `readAccountRecentProjects:379` malformed JSON/non-array को fallback देता है। `synchronizeAccountRecentProjects:430` `:pending` JSON parse और iteration सीधे करता है; bad JSON/non-array sync task reject करेगा। Task cleanup है इसलिए permanent stuck queue का प्रमाण नहीं। Recoverable local recent sync रुक सकती है।

योजना: shared typed decoder और corrupt pending entries की non-destructive quarantine/retry। Account isolation और pending timestamp comparison न हटाएँ; whole localStorage reset नहीं। Browser storage-quota errors भी persistence contract में अलग जाँचें।

### B03-R2-01 — project identity APIs के लिए साझा contract चाहिए

Local native folder identity, linked/cloud `[instance,user,project]`, profile routing और recent-entry IDs अलग काम करते हैं। Host `cloudIdentity()` profile alias हटाकर same project tab reuse करता है; sessionKey भी instance/user/project से lease reuse करता है। यह intentional behavior है, duplication bug नहीं।

Plan: stable identity helpers/contract table के बाद ही consolidation। Profile ID हटाने का नियम सभी storage keys पर लागू न करें। B02 conclusion identity केवल folder/title लेती है; इस batch का account-recents key `[instanceId,userId]` सही scoped उदाहरण है। Conclusion migration अभी unresolved है; settings code नहीं बदला।

### B03-R1-01 — deletion का कोई सुरक्षित candidate नहीं

Legacy history fallback, v2 metadata + per-ID handle cache, retained failed-release session IDs, saved tab aliases और per-page local-session choice सभी compatibility/recovery कार्य करते हैं। Keep। `readBrowserProjectHistoryEntries()` legacy list हमेशा पढ़ता है; optimization से पहले fallback guarantee जाँचें, इसे unused न मानें।

## सुरक्षित contracts और पुराने प्रश्न

- Guest workspace library JSON authoritative है; malformed schema पर throw होता है, उसे draft reader की तरह blindly rewrite नहीं किया जाता। Missing file bootstrap में केवल उसी workspace में resolve होने वाले records seed होते हैं।
- Browser history handles अलग रखता है; handle cache failure metadata को नहीं मिटाता। Recents hide और registry removal अलग हैं।
- History lock acquisition timeout पर mutation unlocked नहीं चलती। Web Locks अनुपस्थित हों तो `update()` direct चलता है; cross-window concurrency guarantee उस fallback में नहीं है। Supported environment matrix में इसे जाँचना बाकी है।
- Tab close save failure पर live record वापस रखता है; closeAll पहले सभी prepareClose करता है, फिर dispose। Cloud offline close local pending recovery पर निर्भर है; working-store durability का live प्रमाण अभी लंबित है।
- Restore same-origin allowed-page filter और cloud instance/user validation करता है। Profile aliases/native folder aliases reuse के tests पास हैं।
- Hidden iframe अपने editor/undo/timers रखता है। `prepareClose` running autosave का अधिकतम 30 सेकंड इंतजार करता है। इसलिए sibling-tab activation को same-realm document replacement मानना गलत होगा। B02 autosave switch-race प्रश्न पूरी तरह बंद नहीं: same-realm library/news switching और in-flight operations अलग review चाहती हैं।
- Per-page local session choice capture shared sessionStorage compatibility value से sibling tabs को अलग रखता है; इसे global preference में collapse न करें।

## File/system map

गिनती reviewed responsibility groups की है; अंतिम PROJECT.md subsystem totals नहीं।

| फ़ाइल | समूह | स्थिति |
|---|---|---|
| 06s-project-session.js | acquire/borrow serialization; renew/loss recovery; release/retention; takeover prompt/lifecycle — 4 | full source reviewed; real server/browser pending |
| 06w-project-tab-host.js | records/activation; queued opens/dedup; iframe boot/prompts; close/logout; persistence/restore — 5 | full source reviewed; native-provider failure paths pending |
| 06x-project-tabs.js | viewport UI; close-save barrier; page context/dispose; refresh/readiness/events — 4 | full source reviewed; real browser interaction pending |
| 06c-workspace-library-settings.js | library authority/cache; locks/prune; account recents; session context; move/delete — 5 scoped groups | partial; other UI/settings/project-create flows pending |

## Verification

`node --test tests/project-library.test.js tests/project-library-groups.test.js tests/project-library-actions.test.js tests/project-tabs.test.js tests/project-session.test.js tests/local-account-selection.test.js tests/account-recent-projects.test.js tests/linked-project-navigation.test.js`: **99/99 pass**, failures/skips 0। Mock probes: malformed saved-tabs failure और existing-lease loss notification gap reproduced।

Tests mocked/source-contract oriented हैं। Destructive file operations, real takeover, multi-window native folder concurrency और actual browser reload नहीं चलाए। कोई historical regression सिद्ध नहीं; findings current gaps/conditional risks हैं। कोई fix/removal approved या applied नहीं।

अगला batch core editor (Hindi input, history, virtual pipeline, selection और save identity)। Outstanding: sibling-tab folder mutation guard, conclusion key migration, same-realm autosave switch race और profile/session authorization behavior।
