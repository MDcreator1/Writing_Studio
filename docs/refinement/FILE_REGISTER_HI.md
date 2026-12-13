# परियोजना फ़ाइल रजिस्टर — स्वचालित आधार

यह प्रारंभिक संरचनात्मक स्कैन है। भूमिका path से अनुमानित है; function count सिस्टमों की संख्या नहीं है। प्रत्येक फ़ाइल के वास्तविक काम, सिस्टमों की संख्या और व्यवहार का सत्यापन अगली गहरी समीक्षा में करना है। कोई संदर्भ न मिलना unused होने का प्रमाण नहीं है: globals, inline handlers, dynamic loading और CSS selectors अलग जाँचें।

कुल कोड फ़ाइलें: **225**।

| फ़ाइल | श्रेणी | पंक्तियाँ | नामित functions | सीधे संदर्भ देने वाली फ़ाइलें | समीक्षा |
|---|---|---:|---:|---:|---|
| `ai-agents.html` | पेज / HTML shell | 182 | 0 | 0 | लंबित |
| `assets/pages/ai-agents/css/ai-agents.css` | दृश्य शैली / responsive नियम | 630 | 0 | 1 | लंबित |
| `assets/pages/ai-agents/js/ai-agents.js` | ब्राउज़र व्यवहार | 388 | 17 | 1 | लंबित |
| `assets/pages/home/css/00-home-page.css` | दृश्य शैली / responsive नियम | 782 | 0 | 1 | लंबित |
| `assets/pages/home/css/01-home-responsive.css` | दृश्य शैली / responsive नियम | 119 | 0 | 1 | लंबित |
| `assets/pages/home/js/00-home-page.js` | ब्राउज़र व्यवहार | 213 | 8 | 1 | लंबित |
| `assets/pages/home/js/01-home-responsive.js` | ब्राउज़र व्यवहार | 13 | 1 | 1 | लंबित |
| `assets/pages/home/js/overview/00-home-overview-utils.js` | ब्राउज़र व्यवहार | 119 | 12 | 1 | लंबित |
| `assets/pages/home/js/overview/01-story-writing-overview.js` | ब्राउज़र व्यवहार | 60 | 0 | 1 | लंबित |
| `assets/pages/home/js/overview/02-novel-writing-overview.js` | ब्राउज़र व्यवहार | 78 | 0 | 1 | लंबित |
| `assets/pages/home/js/overview/03-news-article-overview.js` | ब्राउज़र व्यवहार | 52 | 0 | 1 | लंबित |
| `assets/pages/home/js/overview/04-essay-longform-overview.js` | ब्राउज़र व्यवहार | 50 | 0 | 1 | लंबित |
| `assets/pages/home/js/overview/05-poetry-overview.js` | ब्राउज़र व्यवहार | 49 | 0 | 1 | लंबित |
| `assets/pages/home/js/overview/06-screenplay-overview.js` | ब्राउज़र व्यवहार | 49 | 0 | 1 | लंबित |
| `assets/pages/home/temporary-home-overview-panel.html` | पेज / HTML shell | 49 | 0 | 0 | लंबित |
| `assets/pages/news-article-editor/css/00-news-editor.css` | दृश्य शैली / responsive नियम | 1447 | 0 | 1 | लंबित |
| `assets/pages/news-article-editor/js/00-news-editor.js` | ब्राउज़र व्यवहार | 1599 | 105 | 1 | लंबित |
| `assets/pages/project-details/css/00-project-details.css` | दृश्य शैली / responsive नियम | 5628 | 0 | 1 | लंबित |
| `assets/pages/project-details/js/00a-details-foundation-documents.js` | ब्राउज़र व्यवहार | 1425 | 98 | 1 | लंबित |
| `assets/pages/project-details/js/00b-details-document-names.js` | ब्राउज़र व्यवहार | 1355 | 70 | 1 | लंबित |
| `assets/pages/project-details/js/00c-details-facts-graphs.js` | ब्राउज़र व्यवहार | 1441 | 72 | 1 | लंबित |
| `assets/pages/project-details/js/00d-details-tabs-browsers.js` | ब्राउज़र व्यवहार | 767 | 22 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/00-editor-layout.css` | दृश्य शैली / responsive नियम | 3882 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/01-floating-tools.css` | दृश्य शैली / responsive नियम | 1046 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/02-side-panels.css` | दृश्य शैली / responsive नियम | 4608 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/03-focus-responsive.css` | दृश्य शैली / responsive नियम | 1631 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/04-advanced-draft-promote.css` | दृश्य शैली / responsive नियम | 1286 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/05-text-import.css` | दृश्य शैली / responsive नियम | 729 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/06-advanced-editor-settings.css` | दृश्य शैली / responsive नियम | 1859 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/07-advanced-word-editing.css` | दृश्य शैली / responsive नियम | 2513 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/08-mobile-floating-panels.css` | दृश्य शैली / responsive नियम | 174 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/css/09-mobile-settings.css` | दृश्य शैली / responsive नियम | 233 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00-hindi-unicode-input.js` | ब्राउज़र व्यवहार | 1094 | 62 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00a-chapter-sidebar-data.js` | ब्राउज़र व्यवहार | 33 | 3 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00b-workspace-section-loader.js` | ब्राउज़र व्यवहार | 139 | 13 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00c-facts-panel-data.js` | ब्राउज़र व्यवहार | 59 | 6 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00d-first-project-open-repair.js` | ब्राउज़र व्यवहार | 36 | 3 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00e-initial-rendering-store.js` | ब्राउज़र व्यवहार | 955 | 60 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00f-rendering-snapshot-tools.js` | ब्राउज़र व्यवहार | 161 | 11 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js` | ब्राउज़र व्यवहार | 66 | 5 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/00fb-naming-scan-memory.js` | ब्राउज़र व्यवहार | 65 | 3 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01a-editor-foundation-history.js` | ब्राउज़र व्यवहार | 1415 | 80 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01b-history-auto-scroll.js` | ब्राउज़र व्यवहार | 1391 | 99 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01c-auto-scroll-find.js` | ब्राउज़र व्यवहार | 875 | 46 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js` | ब्राउज़र व्यवहार | 1502 | 33 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01e-chapter-parts.js` | ब्राउज़र व्यवहार | 1575 | 95 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01f-drafts-management.js` | ब्राउज़र व्यवहार | 1605 | 45 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01g-trash-drafts-virtualization.js` | ब्राउज़र व्यवहार | 1542 | 67 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01h-virtual-editor-pipeline.js` | ब्राउज़र व्यवहार | 1577 | 57 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01i-draft-promote-smart-clipboard.js` | ब्राउज़र व्यवहार | 1671 | 70 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/01ia-draft-operation-progress.js` | ब्राउज़र व्यवहार | 52 | 3 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/02a-find-replace-core.js` | ब्राउज़र व्यवहार | 1540 | 95 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/02b-editor-formatting-ai.js` | ब्राउज़र व्यवहार | 1536 | 91 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/02c-find-results-word-editing.js` | ब्राउज़र व्यवहार | 1335 | 82 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/02d-side-info-scroll-thumbs.js` | ब्राउज़र व्यवहार | 217 | 16 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03a-naming-panel-core.js` | ब्राउज़र व्यवहार | 1457 | 102 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03aa-naming-deep-scan-source.js` | ब्राउज़र व्यवहार | 150 | 4 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03b-naming-categories-search.js` | ब्राउज़र व्यवहार | 1409 | 74 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03c-naming-deep-scan-facts.js` | ब्राउज़र व्यवहार | 1867 | 88 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03d-naming-category-sort.js` | ब्राउज़र व्यवहार | 113 | 7 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03e-name-detail-aliases.js` | ब्राउज़र व्यवहार | 47 | 1 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03f-naming-portable-transfer.js` | ब्राउज़र व्यवहार | 670 | 36 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03g-tablet-side-panel.js` | ब्राउज़र व्यवहार | 52 | 2 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03h-story-title-fit.js` | ब्राउज़र व्यवहार | 40 | 2 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03i-mobile-save-status.js` | ब्राउज़र व्यवहार | 16 | 1 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03j-mobile-chapters-panel.js` | ब्राउज़र व्यवहार | 57 | 3 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03k-mobile-story-title.js` | ब्राउज़र व्यवहार | 42 | 2 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03l-mobile-chapter-tabs.js` | ब्राउज़र व्यवहार | 44 | 2 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03m-mobile-floating-panels.js` | ब्राउज़र व्यवहार | 128 | 4 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/03n-mobile-editor-presentation.js` | ब्राउज़र व्यवहार | 78 | 6 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/04-editor-boot.js` | ब्राउज़र व्यवहार | 2 | 0 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/05-advanced-draft-promote.js` | ब्राउज़र व्यवहार | 1299 | 73 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/05a-advanced-import-splitting.js` | ब्राउज़र व्यवहार | 76 | 4 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/05b-text-import-progress.js` | ब्राउज़र व्यवहार | 337 | 3 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/06-text-import.js` | ब्राउज़र व्यवहार | 407 | 24 | 1 | लंबित |
| `assets/pages/story-novel-project-editor/js/editor-html-bridge-worker.js` | ब्राउज़र व्यवहार | 253 | 12 | 0 | लंबित |
| `assets/pages/story-novel-project-editor/js/editor-processing-worker.js` | ब्राउज़र व्यवहार | 136 | 11 | 0 | लंबित |
| `assets/shared/css/00-base.css` | दृश्य शैली / responsive नियम | 1376 | 0 | 5 | लंबित |
| `assets/shared/css/01-find-modals.css` | दृश्य शैली / responsive नियम | 1411 | 0 | 4 | लंबित |
| `assets/shared/css/99-theme-overrides.css` | दृश्य शैली / responsive नियम | 835 | 0 | 4 | लंबित |
| `assets/shared/css/cloud-login.css` | दृश्य शैली / responsive नियम | 980 | 0 | 4 | लंबित |
| `assets/shared/css/document-naming-opening.css` | दृश्य शैली / responsive नियम | 105 | 0 | 1 | लंबित |
| `assets/shared/css/document-opening.css` | दृश्य शैली / responsive नियम | 86 | 0 | 1 | लंबित |
| `assets/shared/css/editor-startup-skeleton.css` | दृश्य शैली / responsive नियम | 268 | 0 | 1 | लंबित |
| `assets/shared/css/linked-review.css` | दृश्य शैली / responsive नियम | 363 | 0 | 4 | लंबित |
| `assets/shared/css/local-file-project.css` | दृश्य शैली / responsive नियम | 698 | 0 | 2 | लंबित |
| `assets/shared/css/overflow-labels.css` | दृश्य शैली / responsive नियम | 39 | 0 | 1 | लंबित |
| `assets/shared/css/project-tabs.css` | दृश्य शैली / responsive नियम | 458 | 0 | 3 | लंबित |
| `assets/shared/js/00-icon-registry.js` | ब्राउज़र व्यवहार | 139 | 4 | 4 | लंबित |
| `assets/shared/js/01-shortcut-tooltips.js` | ब्राउज़र व्यवहार | 147 | 9 | 4 | लंबित |
| `assets/shared/js/02-floating-panel-focus-return.js` | ब्राउज़र व्यवहार | 467 | 28 | 3 | लंबित |
| `assets/shared/js/03-theme-controller.js` | ब्राउज़र व्यवहार | 398 | 27 | 4 | लंबित |
| `assets/shared/js/04a-state-defaults-normalization.js` | ब्राउज़र व्यवहार | 1716 | 71 | 4 | लंबित |
| `assets/shared/js/04aa-naming-matcher.js` | ब्राउज़र व्यवहार | 54 | 3 | 1 | लंबित |
| `assets/shared/js/04b-editor-document-state.js` | ब्राउज़र व्यवहार | 545 | 38 | 4 | लंबित |
| `assets/shared/js/05-floating-panel-positions.js` | ब्राउज़र व्यवहार | 344 | 5 | 4 | लंबित |
| `assets/shared/js/05a-editor-advanced-config.js` | ब्राउज़र व्यवहार | 1658 | 75 | 1 | लंबित |
| `assets/shared/js/05aa-advanced-import-promote-settings.js` | ब्राउज़र व्यवहार | 398 | 33 | 1 | लंबित |
| `assets/shared/js/05b-advanced-word-editing.js` | ब्राउज़र व्यवहार | 1842 | 117 | 1 | लंबित |
| `assets/shared/js/06a-project-storage-foundation.js` | ब्राउज़र व्यवहार | 1592 | 117 | 4 | लंबित |
| `assets/shared/js/06aa-naming-file-safety.js` | ब्राउज़र व्यवहार | 364 | 18 | 4 | लंबित |
| `assets/shared/js/06ab-editor-startup-skeleton.js` | ब्राउज़र व्यवहार | 41 | 6 | 1 | लंबित |
| `assets/shared/js/06ac-document-opening.js` | ब्राउज़र व्यवहार | 49 | 7 | 1 | लंबित |
| `assets/shared/js/06ad-overflow-labels.js` | ब्राउज़र व्यवहार | 38 | 2 | 1 | लंबित |
| `assets/shared/js/06b-workspace-restore-autosave.js` | ब्राउज़र व्यवहार | 1712 | 75 | 4 | लंबित |
| `assets/shared/js/06c-workspace-library-settings.js` | ब्राउज़र व्यवहार | 3288 | 172 | 4 | लंबित |
| `assets/shared/js/06ca-library-transfers.js` | ब्राउज़र व्यवहार | 384 | 20 | 4 | लंबित |
| `assets/shared/js/06d-editor-paste-settings.js` | ब्राउज़र व्यवहार | 1504 | 70 | 4 | लंबित |
| `assets/shared/js/06e-storage-contracts.js` | ब्राउज़र व्यवहार | 51 | 6 | 5 | लंबित |
| `assets/shared/js/06f-local-folder-adapter.js` | ब्राउज़र व्यवहार | 81 | 12 | 5 | लंबित |
| `assets/shared/js/06g-project-repository.js` | ब्राउज़र व्यवहार | 45 | 8 | 5 | लंबित |
| `assets/shared/js/06h-paragraph-model.js` | ब्राउज़र व्यवहार | 80 | 6 | 5 | लंबित |
| `assets/shared/js/06i-working-store.js` | ब्राउज़र व्यवहार | 232 | 15 | 5 | लंबित |
| `assets/shared/js/06j-editor-working-copy.js` | ब्राउज़र व्यवहार | 97 | 8 | 5 | लंबित |
| `assets/shared/js/06k-sync-identity.js` | ब्राउज़र व्यवहार | 54 | 7 | 5 | लंबित |
| `assets/shared/js/06l-remote-adapter.js` | ब्राउज़र व्यवहार | 129 | 7 | 4 | लंबित |
| `assets/shared/js/06m-database-profiles.js` | ब्राउज़र व्यवहार | 84 | 9 | 4 | लंबित |
| `assets/shared/js/06n-remote-workspace.js` | ब्राउज़र व्यवहार | 475 | 23 | 4 | लंबित |
| `assets/shared/js/06o-database-editor.js` | ब्राउज़र व्यवहार | 749 | 50 | 4 | लंबित |
| `assets/shared/js/06p-database-panel.js` | ब्राउज़र व्यवहार | 1518 | 46 | 4 | लंबित |
| `assets/shared/js/06q-folder-sync.js` | ब्राउज़र व्यवहार | 807 | 32 | 4 | लंबित |
| `assets/shared/js/06r-linked-editor-status.js` | ब्राउज़र व्यवहार | 107 | 5 | 1 | लंबित |
| `assets/shared/js/06s-project-session.js` | ब्राउज़र व्यवहार | 90 | 8 | 4 | लंबित |
| `assets/shared/js/06t-project-data.js` | ब्राउज़र व्यवहार | 65 | 7 | 4 | लंबित |
| `assets/shared/js/06u-linked-review-model.js` | ब्राउज़र व्यवहार | 99 | 9 | 4 | लंबित |
| `assets/shared/js/06v-linked-review.js` | ब्राउज़र व्यवहार | 572 | 22 | 4 | लंबित |
| `assets/shared/js/06w-linked-review-panel.js` | ब्राउज़र व्यवहार | 128 | 11 | 4 | लंबित |
| `assets/shared/js/06w-project-tab-host.js` | ब्राउज़र व्यवहार | 241 | 15 | 3 | लंबित |
| `assets/shared/js/06x-project-tabs.js` | ब्राउज़र व्यवहार | 180 | 4 | 3 | लंबित |
| `assets/shared/js/06z-local-files-store.js` | ब्राउज़र व्यवहार | 97 | 11 | 4 | लंबित |
| `assets/shared/js/06za-local-file-project.js` | ब्राउज़र व्यवहार | 369 | 23 | 4 | लंबित |
| `assets/shared/js/06zb-local-markdown.js` | ब्राउज़र व्यवहार | 298 | 24 | 4 | लंबित |
| `home.html` | पेज / HTML shell | 289 | 0 | 5 | लंबित |
| `local-file-editor.html` | पेज / HTML shell | 4 | 0 | 0 | लंबित |
| `news-article-editor.html` | पेज / HTML shell | 136 | 0 | 0 | लंबित |
| `project-details.html` | पेज / HTML shell | 263 | 0 | 0 | लंबित |
| `scripts/extract_naming_contexts.mjs` | डेवलपर utility | 58 | 1 | 0 | लंबित |
| `scripts/refinement-inventory.mjs` | डेवलपर utility | 50 | 1 | 0 | लंबित |
| `server/migrations/001_storage.sql` | डेटाबेस schema migration | 55 | 0 | 1 | लंबित |
| `server/migrations/002_staged_batches.sql` | डेटाबेस schema migration | 15 | 0 | 0 | लंबित |
| `server/migrations/003_owner_workspaces.sql` | डेटाबेस schema migration | 25 | 0 | 0 | लंबित |
| `server/migrations/004_render_summaries.sql` | डेटाबेस schema migration | 58 | 0 | 0 | लंबित |
| `server/migrations/005_cloud_accounts.sql` | डेटाबेस schema migration | 8 | 0 | 0 | लंबित |
| `server/migrations/006_workspace_folder.sql` | डेटाबेस schema migration | 3 | 0 | 0 | लंबित |
| `server/migrations/007_external_projects.sql` | डेटाबेस schema migration | 10 | 0 | 0 | लंबित |
| `server/migrations/008_cloud_administration.sql` | डेटाबेस schema migration | 11 | 0 | 0 | लंबित |
| `server/migrations/009_project_sessions.sql` | डेटाबेस schema migration | 10 | 0 | 0 | लंबित |
| `server/migrations/010_account_recent_projects.sql` | डेटाबेस schema migration | 10 | 0 | 0 | लंबित |
| `server/migrations/011_project_link_modes.sql` | डेटाबेस schema migration | 9 | 0 | 0 | लंबित |
| `server/scripts/verify-postgres.mjs` | डेवलपर utility | 49 | 1 | 0 | लंबित |
| `server/src/cloud-administration.js` | सर्वर सेवा | 105 | 4 | 1 | लंबित |
| `server/src/db.js` | सर्वर सेवा | 33 | 2 | 9 | लंबित |
| `server/src/http.js` | सर्वर सेवा | 256 | 3 | 6 | लंबित |
| `server/src/lan.js` | सर्वर सेवा | 50 | 1 | 1 | लंबित |
| `server/src/migrate.js` | सर्वर सेवा | 6 | 0 | 0 | लंबित |
| `server/src/project-links.js` | सर्वर सेवा | 25 | 1 | 2 | लंबित |
| `server/src/project-sessions.js` | सर्वर सेवा | 47 | 3 | 2 | लंबित |
| `server/src/recent-projects.js` | सर्वर सेवा | 45 | 1 | 3 | लंबित |
| `server/src/staging.js` | सर्वर सेवा | 80 | 3 | 1 | लंबित |
| `server/src/start.js` | सर्वर सेवा | 45 | 0 | 0 | लंबित |
| `server/src/storage.js` | सर्वर सेवा | 234 | 5 | 5 | लंबित |
| `server/src/validation.js` | सर्वर सेवा | 41 | 8 | 7 | लंबित |
| `server/tests/folder-complete-data.test.js` | परीक्षण / harness | 215 | 0 | 0 | लंबित |
| `server/tests/limits.test.js` | परीक्षण / harness | 33 | 0 | 0 | लंबित |
| `server/tests/project-links.test.js` | परीक्षण / harness | 32 | 0 | 0 | लंबित |
| `server/tests/recent-projects.test.js` | परीक्षण / harness | 37 | 0 | 0 | लंबित |
| `server/tests/remote-client.test.js` | परीक्षण / harness | 236 | 1 | 0 | लंबित |
| `server/tests/storage-api.test.js` | परीक्षण / harness | 382 | 1 | 0 | लंबित |
| `story-novel-focus-editor.html` | पेज / HTML shell | 95 | 0 | 0 | लंबित |
| `story-novel-project-editor.html` | पेज / HTML shell | 1416 | 0 | 2 | लंबित |
| `tests/account-recent-projects.test.js` | परीक्षण / harness | 141 | 5 | 0 | लंबित |
| `tests/build-local-markdown-browser.cjs` | परीक्षण / harness | 6 | 0 | 0 | लंबित |
| `tests/build-storage-browser-harness.cjs` | परीक्षण / harness | 1267 | 2 | 0 | लंबित |
| `tests/cloud-batch-promotion.test.js` | परीक्षण / harness | 22 | 1 | 0 | लंबित |
| `tests/cloud-home-visibility.test.js` | परीक्षण / harness | 41 | 2 | 0 | लंबित |
| `tests/cloud-merge-performance.test.js` | परीक्षण / harness | 23 | 1 | 0 | लंबित |
| `tests/database-profile-resume.test.js` | परीक्षण / harness | 16 | 1 | 0 | लंबित |
| `tests/document-opening.test.js` | परीक्षण / harness | 13 | 0 | 0 | लंबित |
| `tests/draft-batch-promotion.test.js` | परीक्षण / harness | 59 | 4 | 0 | लंबित |
| `tests/draft-merge-safety.test.js` | परीक्षण / harness | 102 | 3 | 0 | लंबित |
| `tests/draft-operation-progress.test.js` | परीक्षण / harness | 56 | 0 | 0 | लंबित |
| `tests/editor-startup-failure.test.js` | परीक्षण / harness | 28 | 2 | 0 | लंबित |
| `tests/editor-startup-skeleton.test.js` | परीक्षण / harness | 32 | 1 | 0 | लंबित |
| `tests/editor-working-copy.test.js` | परीक्षण / harness | 47 | 0 | 0 | लंबित |
| `tests/fixtures/local-markdown-browser.html` | परीक्षण / harness | 328 | 0 | 0 | लंबित |
| `tests/folder-sync-performance.test.js` | परीक्षण / harness | 70 | 1 | 0 | लंबित |
| `tests/folder-upload-selection.test.js` | परीक्षण / harness | 64 | 2 | 0 | लंबित |
| `tests/hindi-dependent-input.test.js` | परीक्षण / harness | 11 | 0 | 0 | लंबित |
| `tests/library-link-disconnect.test.js` | परीक्षण / harness | 37 | 0 | 0 | लंबित |
| `tests/library-transfers.test.js` | परीक्षण / harness | 168 | 2 | 0 | लंबित |
| `tests/linked-editor-status.test.js` | परीक्षण / harness | 69 | 1 | 0 | लंबित |
| `tests/linked-folder-cloud-only.test.js` | परीक्षण / harness | 43 | 5 | 0 | लंबित |
| `tests/linked-project-navigation.test.js` | परीक्षण / harness | 206 | 5 | 0 | लंबित |
| `tests/linked-review-gate.test.js` | परीक्षण / harness | 29 | 1 | 0 | लंबित |
| `tests/linked-review-model.test.js` | परीक्षण / harness | 23 | 0 | 0 | लंबित |
| `tests/linked-review-verification.test.js` | परीक्षण / harness | 37 | 1 | 0 | लंबित |
| `tests/local-account-selection.test.js` | परीक्षण / harness | 28 | 3 | 0 | लंबित |
| `tests/local-file-opening.test.js` | परीक्षण / harness | 27 | 1 | 0 | लंबित |
| `tests/local-file-removal.test.js` | परीक्षण / harness | 39 | 2 | 0 | लंबित |
| `tests/local-file-word-count.test.js` | परीक्षण / harness | 24 | 1 | 0 | लंबित |
| `tests/local-files.test.js` | परीक्षण / harness | 102 | 3 | 0 | लंबित |
| `tests/local-folder-adapter.test.js` | परीक्षण / harness | 47 | 0 | 0 | लंबित |
| `tests/local-markdown.test.js` | परीक्षण / harness | 22 | 0 | 0 | लंबित |
| `tests/merge-snapshot-options.test.js` | परीक्षण / harness | 10 | 6 | 0 | लंबित |
| `tests/naming-category-normalization.test.js` | परीक्षण / harness | 23 | 2 | 0 | लंबित |
| `tests/naming-scan-execution.test.js` | परीक्षण / harness | 57 | 2 | 0 | लंबित |
| `tests/naming-scoped-scan.test.js` | परीक्षण / harness | 34 | 0 | 0 | लंबित |
| `tests/paragraph-model.test.js` | परीक्षण / harness | 21 | 0 | 0 | लंबित |
| `tests/part-details-action-height.test.js` | परीक्षण / harness | 20 | 3 | 0 | लंबित |
| `tests/profile-workspace-unlink.test.js` | परीक्षण / harness | 19 | 1 | 0 | लंबित |
| `tests/project-data.test.js` | परीक्षण / harness | 25 | 1 | 0 | लंबित |
| `tests/project-handle-storage.test.js` | परीक्षण / harness | 55 | 2 | 0 | लंबित |
| `tests/project-library-actions.test.js` | परीक्षण / harness | 87 | 2 | 0 | लंबित |
| `tests/project-library-groups.test.js` | परीक्षण / harness | 96 | 3 | 0 | लंबित |
| `tests/project-library.test.js` | परीक्षण / harness | 473 | 4 | 0 | लंबित |
| `tests/project-repository.test.js` | परीक्षण / harness | 33 | 0 | 0 | लंबित |
| `tests/project-session.test.js` | परीक्षण / harness | 83 | 1 | 0 | लंबित |
| `tests/project-startup-restore.test.js` | परीक्षण / harness | 100 | 9 | 0 | लंबित |
| `tests/project-tabs.test.js` | परीक्षण / harness | 200 | 1 | 0 | लंबित |
| `tests/remote-adapter.test.js` | परीक्षण / harness | 21 | 0 | 0 | लंबित |
| `tests/remote-ordering.test.js` | परीक्षण / harness | 20 | 0 | 0 | लंबित |
| `tests/run-storage-browser-test.cjs` | परीक्षण / harness | 100 | 1 | 0 | लंबित |
| `tests/storage-contracts.test.js` | परीक्षण / harness | 24 | 0 | 0 | लंबित |
| `tests/storage-integration.test.js` | परीक्षण / harness | 57 | 0 | 0 | लंबित |
| `tests/workspace-folder-selection.test.js` | परीक्षण / harness | 155 | 1 | 0 | लंबित |

## एक ही नाम वाले functions — समीक्षा संकेत

अलग lexical scope में एक ही नाम सामान्य हो सकता है। यह सूची duplicate implementation या bug का प्रमाण नहीं है।

- `escapeHtml`: `assets/pages/ai-agents/js/ai-agents.js`, `assets/shared/js/06d-editor-paste-settings.js`
- `saveToStorage`: `assets/pages/home/js/00-home-page.js`, `assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js`
- `renderStoryTypeOptions`: `assets/pages/home/js/00-home-page.js`, `assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js`
- `htmlToPlainText`: `assets/pages/news-article-editor/js/00-news-editor.js`, `assets/pages/story-novel-project-editor/js/03b-naming-categories-search.js`
- `renderTags`: `assets/pages/news-article-editor/js/00-news-editor.js`, `assets/pages/story-novel-project-editor/js/03c-naming-deep-scan-facts.js`
- `renderAll`: `assets/pages/news-article-editor/js/00-news-editor.js`, `assets/shared/js/05b-advanced-word-editing.js`
- `projectDetailsClampNumber`: `assets/pages/project-details/js/00a-details-foundation-documents.js`, `assets/pages/project-details/js/00b-details-document-names.js`
- `editorTextOffsetPosition`: `assets/pages/story-novel-project-editor/js/00-hindi-unicode-input.js`, `assets/pages/story-novel-project-editor/js/02a-find-replace-core.js`
- `loadProjectData`: `assets/pages/story-novel-project-editor/js/00a-chapter-sidebar-data.js`, `assets/pages/story-novel-project-editor/js/00c-facts-panel-data.js`
- `reset`: `assets/pages/story-novel-project-editor/js/00b-workspace-section-loader.js`, `assets/pages/story-novel-project-editor/js/00e-initial-rendering-store.js`
- `begin`: `assets/pages/story-novel-project-editor/js/00d-first-project-open-repair.js`, `assets/shared/js/06ac-document-opening.js`
- `readJson`: `assets/pages/story-novel-project-editor/js/00e-initial-rendering-store.js`, `assets/shared/js/06f-local-folder-adapter.js`
- `writeJson`: `assets/pages/story-novel-project-editor/js/00e-initial-rendering-store.js`, `assets/shared/js/06f-local-folder-adapter.js`
- `run`: `assets/pages/story-novel-project-editor/js/00f-rendering-snapshot-tools.js`, `assets/pages/story-novel-project-editor/js/01ia-draft-operation-progress.js`, `assets/shared/js/06g-project-repository.js`
- `plan`: `assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js`, `assets/shared/js/06u-linked-review-model.js`
- `update`: `assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js`, `assets/pages/story-novel-project-editor/js/02d-side-info-scroll-thumbs.js`, `assets/shared/js/06w-linked-review-panel.js`, `assets/shared/js/06w-project-tab-host.js`
- `create`: `assets/pages/story-novel-project-editor/js/00fb-naming-scan-memory.js`, `assets/shared/js/04aa-naming-matcher.js`, `assets/shared/js/06f-local-folder-adapter.js`, `assets/shared/js/06i-working-store.js`, `assets/shared/js/06j-editor-working-copy.js`, `assets/shared/js/06k-sync-identity.js`, `assets/shared/js/06l-remote-adapter.js`, `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06q-folder-sync.js`, `assets/shared/js/06w-project-tab-host.js`
- `normalizeScanText`: `assets/pages/story-novel-project-editor/js/01b-history-auto-scroll.js`, `assets/pages/story-novel-project-editor/js/editor-processing-worker.js`
- `escapeRegExp`: `assets/pages/story-novel-project-editor/js/01b-history-auto-scroll.js`, `assets/pages/story-novel-project-editor/js/editor-processing-worker.js`
- `moveChaptersToDraft`: `assets/pages/story-novel-project-editor/js/01f-drafts-management.js`, `assets/shared/js/06o-database-editor.js`
- `stop`: `assets/pages/story-novel-project-editor/js/01g-trash-drafts-virtualization.js`, `assets/shared/js/06ad-overflow-labels.js`
- `start`: `assets/pages/story-novel-project-editor/js/01g-trash-drafts-virtualization.js`, `assets/pages/story-novel-project-editor/js/02d-side-info-scroll-thumbs.js`, `assets/shared/js/06ad-overflow-labels.js`
- `addDraft`: `assets/pages/story-novel-project-editor/js/01h-virtual-editor-pipeline.js`, `assets/shared/js/06o-database-editor.js`
- `discover`: `assets/pages/story-novel-project-editor/js/02d-side-info-scroll-thumbs.js`, `assets/pages/story-novel-project-editor/js/03m-mobile-floating-panels.js`
- `setOpen`: `assets/pages/story-novel-project-editor/js/03g-tablet-side-panel.js`, `assets/pages/story-novel-project-editor/js/03j-mobile-chapters-panel.js`
- `positionPanel`: `assets/pages/story-novel-project-editor/js/03g-tablet-side-panel.js`, `assets/pages/story-novel-project-editor/js/03j-mobile-chapters-panel.js`
- `updateLayout`: `assets/pages/story-novel-project-editor/js/03k-mobile-story-title.js`, `assets/pages/story-novel-project-editor/js/03l-mobile-chapter-tabs.js`
- `schedule`: `assets/pages/story-novel-project-editor/js/03m-mobile-floating-panels.js`, `assets/shared/js/06zb-local-markdown.js`
- `sync`: `assets/pages/story-novel-project-editor/js/03n-mobile-editor-presentation.js`, `assets/shared/js/06o-database-editor.js`, `assets/shared/js/06q-folder-sync.js`, `assets/shared/js/06r-linked-editor-status.js`, `assets/shared/js/06zb-local-markdown.js`
- `apply`: `assets/pages/story-novel-project-editor/js/05b-text-import-progress.js`, `assets/shared/js/06h-paragraph-model.js`, `assets/shared/js/06l-remote-adapter.js`, `assets/shared/js/06v-linked-review.js`
- `escapeHTML`: `assets/pages/story-novel-project-editor/js/editor-html-bridge-worker.js`, `assets/pages/story-novel-project-editor/js/editor-processing-worker.js`, `assets/shared/js/05b-advanced-word-editing.js`
- `plainTextToHTML`: `assets/pages/story-novel-project-editor/js/editor-html-bridge-worker.js`, `assets/pages/story-novel-project-editor/js/editor-processing-worker.js`
- `decodeEntities`: `assets/pages/story-novel-project-editor/js/editor-html-bridge-worker.js`, `assets/pages/story-novel-project-editor/js/editor-processing-worker.js`
- `restore`: `assets/shared/js/05b-advanced-word-editing.js`, `assets/shared/js/06o-database-editor.js`, `assets/shared/js/06w-project-tab-host.js`
- `persist`: `assets/shared/js/05b-advanced-word-editing.js`, `assets/shared/js/06w-project-tab-host.js`
- `readHandleText`: `assets/shared/js/06aa-naming-file-safety.js`, `assets/shared/js/06f-local-folder-adapter.js`
- `writeHandleText`: `assets/shared/js/06aa-naming-file-safety.js`, `assets/shared/js/06f-local-folder-adapter.js`
- `addPart`: `assets/shared/js/06b-workspace-restore-autosave.js`, `assets/shared/js/06o-database-editor.js`
- `manualSave`: `assets/shared/js/06b-workspace-restore-autosave.js`, `assets/shared/js/06o-database-editor.js`
- `hash`: `assets/shared/js/06c-workspace-library-settings.js`, `assets/shared/js/06n-remote-workspace.js`
- `inventory`: `assets/shared/js/06c-workspace-library-settings.js`, `assets/shared/js/06q-folder-sync.js`
- `open`: `assets/shared/js/06ca-library-transfers.js`, `assets/shared/js/06i-working-store.js`, `assets/shared/js/06o-database-editor.js`, `assets/shared/js/06p-database-panel.js`, `assets/shared/js/06w-linked-review-panel.js`
- `close`: `assets/shared/js/06ca-library-transfers.js`, `assets/shared/js/06w-project-tab-host.js`
- `refresh`: `assets/shared/js/06ca-library-transfers.js`, `assets/shared/js/06x-project-tabs.js`
- `readText`: `assets/shared/js/06f-local-folder-adapter.js`, `assets/shared/js/06z-local-files-store.js`
- `activate`: `assets/shared/js/06g-project-repository.js`, `assets/shared/js/06p-database-panel.js`, `assets/shared/js/06w-project-tab-host.js`
- `validate`: `assets/shared/js/06h-paragraph-model.js`, `assets/shared/js/06v-linked-review.js`
- `stage`: `assets/shared/js/06i-working-store.js`, `assets/shared/js/06j-editor-working-copy.js`
- `transaction`: `assets/shared/js/06k-sync-identity.js`, `assets/shared/js/06n-remote-workspace.js`
- `connect`: `assets/shared/js/06l-remote-adapter.js`, `assets/shared/js/06m-database-profiles.js`
- `list`: `assets/shared/js/06m-database-profiles.js`, `assets/shared/js/06p-database-panel.js`
- `resume`: `assets/shared/js/06m-database-profiles.js`, `assets/shared/js/06s-project-session.js`
- `openProject`: `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06p-database-panel.js`
- `discardRecovery`: `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06o-database-editor.js`
- `mergeDrafts`: `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06o-database-editor.js`
- `promoteDraft`: `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06o-database-editor.js`
- `promoteDrafts`: `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06o-database-editor.js`
- `resolveConflict`: `assets/shared/js/06n-remote-workspace.js`, `assets/shared/js/06o-database-editor.js`
- `digest`: `assets/shared/js/06q-folder-sync.js`, `assets/shared/js/06z-local-files-store.js`
- `canonical`: `assets/shared/js/06q-folder-sync.js`, `assets/shared/js/06u-linked-review-model.js`
- `render`: `assets/shared/js/06r-linked-editor-status.js`, `assets/shared/js/06w-linked-review-panel.js`, `assets/shared/js/06x-project-tabs.js`, `assets/shared/js/06za-local-file-project.js`
- `record`: `assets/shared/js/06v-linked-review.js`, `assets/shared/js/06z-local-files-store.js`
- `prepare`: `assets/shared/js/06v-linked-review.js`, `assets/shared/js/06za-local-file-project.js`
- `pick`: `assets/shared/js/06z-local-files-store.js`, `assets/shared/js/06za-local-file-project.js`

## हूबहू समान फ़ाइलें

कोई नहीं।
