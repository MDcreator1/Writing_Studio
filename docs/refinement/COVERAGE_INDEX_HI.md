# प्रति-फ़ाइल समीक्षा coverage index

प्रारंभिक सूची: **225 files**। Findings headings: **64** (इनमें keep decisions और investigation भी हैं; यह bug count नहीं)।

Source-reviewed = स्पष्ट full-source review claim; runtime/browser verified नहीं। Partial/mentioned = नाम रिपोर्ट में आया है, पूर्ण review नहीं; exact scope के लिए batch पढ़ें। Structural-only = paths/CSS inventory; semantic review बाकी। Test-source-unreviewed = test चलना उसके source की पूरी समीक्षा नहीं। Snapshot-only = hash, semantic review नहीं।

| स्थिति | फ़ाइलें |
|---|---:|
| partial/mentioned | 45 |
| structural-only | 26 |
| source-reviewed | 18 |
| unreviewed | 74 |
| snapshot-only | 1 |
| test-source-unreviewed | 61 |

| फ़ाइल | समीक्षा स्थिति | Baseline hash | Batch evidence |
|---|---|---|---|
| `ai-agents.html` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md) |
| `assets/pages/ai-agents/css/ai-agents.css` | structural-only | same | — |
| `assets/pages/ai-agents/js/ai-agents.js` | partial/mentioned | same | [08](BATCH_08_REVIEW_HI.md) |
| `assets/pages/home/css/00-home-page.css` | structural-only | same | — |
| `assets/pages/home/css/01-home-responsive.css` | structural-only | same | — |
| `assets/pages/home/js/00-home-page.js` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md) |
| `assets/pages/home/js/01-home-responsive.js` | source-reviewed | same | — |
| `assets/pages/home/js/overview/00-home-overview-utils.js` | unreviewed | same | — |
| `assets/pages/home/js/overview/01-story-writing-overview.js` | unreviewed | same | — |
| `assets/pages/home/js/overview/02-novel-writing-overview.js` | unreviewed | same | — |
| `assets/pages/home/js/overview/03-news-article-overview.js` | unreviewed | same | — |
| `assets/pages/home/js/overview/04-essay-longform-overview.js` | unreviewed | same | — |
| `assets/pages/home/js/overview/05-poetry-overview.js` | unreviewed | same | — |
| `assets/pages/home/js/overview/06-screenplay-overview.js` | unreviewed | same | — |
| `assets/pages/home/temporary-home-overview-panel.html` | structural-only | same | — |
| `assets/pages/news-article-editor/css/00-news-editor.css` | structural-only | same | — |
| `assets/pages/news-article-editor/js/00-news-editor.js` | partial/mentioned | same | [08](BATCH_08_REVIEW_HI.md) |
| `assets/pages/project-details/css/00-project-details.css` | structural-only | same | — |
| `assets/pages/project-details/js/00a-details-foundation-documents.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/project-details/js/00b-details-document-names.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/project-details/js/00c-details-facts-graphs.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/project-details/js/00d-details-tabs-browsers.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/css/00-editor-layout.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/01-floating-tools.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/02-side-panels.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/03-focus-responsive.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/04-advanced-draft-promote.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/05-text-import.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/06-advanced-editor-settings.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/07-advanced-word-editing.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/08-mobile-floating-panels.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/css/09-mobile-settings.css` | structural-only | same | — |
| `assets/pages/story-novel-project-editor/js/00-hindi-unicode-input.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/00a-chapter-sidebar-data.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/00b-workspace-section-loader.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/00c-facts-panel-data.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/00d-first-project-open-repair.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/00e-initial-rendering-store.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/00f-rendering-snapshot-tools.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js` | source-reviewed | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/00fb-naming-scan-memory.js` | source-reviewed | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01a-editor-foundation-history.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01b-history-auto-scroll.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01c-auto-scroll-find.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01e-chapter-parts.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/01f-drafts-management.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/01g-trash-drafts-virtualization.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01h-virtual-editor-pipeline.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01i-draft-promote-smart-clipboard.js` | partial/mentioned | same | [06](BATCH_06_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/01ia-draft-operation-progress.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/02a-find-replace-core.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/02b-editor-formatting-ai.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/02c-find-results-word-editing.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/02d-side-info-scroll-thumbs.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03a-naming-panel-core.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03aa-naming-deep-scan-source.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/03b-naming-categories-search.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03c-naming-deep-scan-facts.js` | partial/mentioned | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/03d-naming-category-sort.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03e-name-detail-aliases.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03f-naming-portable-transfer.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03g-tablet-side-panel.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03h-story-title-fit.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03i-mobile-save-status.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03j-mobile-chapters-panel.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03k-mobile-story-title.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03l-mobile-chapter-tabs.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03m-mobile-floating-panels.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/03n-mobile-editor-presentation.js` | unreviewed | same | — |
| `assets/pages/story-novel-project-editor/js/04-editor-boot.js` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/05-advanced-draft-promote.js` | partial/mentioned | same | [06](BATCH_06_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/05a-advanced-import-splitting.js` | partial/mentioned | same | [06](BATCH_06_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/05b-text-import-progress.js` | partial/mentioned | same | [06](BATCH_06_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/06-text-import.js` | partial/mentioned | same | [06](BATCH_06_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/editor-html-bridge-worker.js` | partial/mentioned | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/pages/story-novel-project-editor/js/editor-processing-worker.js` | snapshot-only | same | [04](BATCH_04_REVIEW_HI.md) |
| `assets/shared/css/00-base.css` | structural-only | same | — |
| `assets/shared/css/01-find-modals.css` | structural-only | same | — |
| `assets/shared/css/99-theme-overrides.css` | partial/mentioned | same | [08](BATCH_08_REVIEW_HI.md) |
| `assets/shared/css/cloud-login.css` | structural-only | same | — |
| `assets/shared/css/document-naming-opening.css` | structural-only | same | — |
| `assets/shared/css/document-opening.css` | structural-only | same | — |
| `assets/shared/css/editor-startup-skeleton.css` | structural-only | same | — |
| `assets/shared/css/linked-review.css` | structural-only | same | — |
| `assets/shared/css/local-file-project.css` | structural-only | same | — |
| `assets/shared/css/overflow-labels.css` | structural-only | same | — |
| `assets/shared/css/project-tabs.css` | structural-only | same | — |
| `assets/shared/js/00-icon-registry.js` | unreviewed | same | — |
| `assets/shared/js/01-shortcut-tooltips.js` | unreviewed | same | — |
| `assets/shared/js/02-floating-panel-focus-return.js` | unreviewed | same | — |
| `assets/shared/js/03-theme-controller.js` | unreviewed | same | — |
| `assets/shared/js/04a-state-defaults-normalization.js` | partial/mentioned | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/04aa-naming-matcher.js` | source-reviewed | same | [05](BATCH_05_REVIEW_HI.md) |
| `assets/shared/js/04b-editor-document-state.js` | partial/mentioned | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/05-floating-panel-positions.js` | unreviewed | same | — |
| `assets/shared/js/05a-editor-advanced-config.js` | partial/mentioned | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/05aa-advanced-import-promote-settings.js` | partial/mentioned | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/05b-advanced-word-editing.js` | unreviewed | same | — |
| `assets/shared/js/06a-project-storage-foundation.js` | partial/mentioned | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/06aa-naming-file-safety.js` | partial/mentioned | same | [06](BATCH_06_REVIEW_HI.md) |
| `assets/shared/js/06ab-editor-startup-skeleton.js` | unreviewed | same | — |
| `assets/shared/js/06ac-document-opening.js` | unreviewed | same | — |
| `assets/shared/js/06ad-overflow-labels.js` | unreviewed | same | — |
| `assets/shared/js/06b-workspace-restore-autosave.js` | partial/mentioned | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/06c-workspace-library-settings.js` | partial/mentioned | same | [03](BATCH_03_REVIEW_HI.md) |
| `assets/shared/js/06ca-library-transfers.js` | unreviewed | same | — |
| `assets/shared/js/06d-editor-paste-settings.js` | unreviewed | same | — |
| `assets/shared/js/06e-storage-contracts.js` | unreviewed | same | — |
| `assets/shared/js/06f-local-folder-adapter.js` | source-reviewed | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/06g-project-repository.js` | unreviewed | same | — |
| `assets/shared/js/06h-paragraph-model.js` | unreviewed | same | — |
| `assets/shared/js/06i-working-store.js` | unreviewed | same | — |
| `assets/shared/js/06j-editor-working-copy.js` | source-reviewed | same | [02](BATCH_02_REVIEW_HI.md) |
| `assets/shared/js/06k-sync-identity.js` | unreviewed | same | — |
| `assets/shared/js/06l-remote-adapter.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `assets/shared/js/06m-database-profiles.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `assets/shared/js/06n-remote-workspace.js` | unreviewed | same | — |
| `assets/shared/js/06o-database-editor.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `assets/shared/js/06p-database-panel.js` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md) |
| `assets/shared/js/06q-folder-sync.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `assets/shared/js/06r-linked-editor-status.js` | unreviewed | same | — |
| `assets/shared/js/06s-project-session.js` | source-reviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `assets/shared/js/06t-project-data.js` | unreviewed | same | — |
| `assets/shared/js/06u-linked-review-model.js` | unreviewed | same | — |
| `assets/shared/js/06v-linked-review.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `assets/shared/js/06w-linked-review-panel.js` | unreviewed | same | — |
| `assets/shared/js/06w-project-tab-host.js` | source-reviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `assets/shared/js/06x-project-tabs.js` | source-reviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `assets/shared/js/06z-local-files-store.js` | unreviewed | same | — |
| `assets/shared/js/06za-local-file-project.js` | unreviewed | same | — |
| `assets/shared/js/06zb-local-markdown.js` | unreviewed | same | — |
| `home.html` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md) |
| `local-file-editor.html` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `news-article-editor.html` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md) |
| `project-details.html` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md), [05](BATCH_05_REVIEW_HI.md) |
| `scripts/extract_naming_contexts.mjs` | unreviewed | same | — |
| `scripts/refinement-inventory.mjs` | unreviewed | same | — |
| `server/migrations/001_storage.sql` | unreviewed | same | — |
| `server/migrations/002_staged_batches.sql` | unreviewed | same | — |
| `server/migrations/003_owner_workspaces.sql` | unreviewed | same | — |
| `server/migrations/004_render_summaries.sql` | unreviewed | same | — |
| `server/migrations/005_cloud_accounts.sql` | unreviewed | same | — |
| `server/migrations/006_workspace_folder.sql` | unreviewed | same | — |
| `server/migrations/007_external_projects.sql` | unreviewed | same | — |
| `server/migrations/008_cloud_administration.sql` | unreviewed | same | — |
| `server/migrations/009_project_sessions.sql` | unreviewed | same | — |
| `server/migrations/010_account_recent_projects.sql` | unreviewed | same | — |
| `server/migrations/011_project_link_modes.sql` | unreviewed | same | — |
| `server/scripts/verify-postgres.mjs` | unreviewed | same | — |
| `server/src/cloud-administration.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `server/src/db.js` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `server/src/http.js` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md), [07](BATCH_07_REVIEW_HI.md) |
| `server/src/lan.js` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `server/src/migrate.js` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `server/src/project-links.js` | unreviewed | same | — |
| `server/src/project-sessions.js` | source-reviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `server/src/recent-projects.js` | unreviewed | same | — |
| `server/src/staging.js` | source-reviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `server/src/start.js` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `server/src/storage.js` | partial/mentioned | same | [07](BATCH_07_REVIEW_HI.md) |
| `server/src/validation.js` | unreviewed | same | — |
| `server/tests/folder-complete-data.test.js` | test-source-unreviewed | same | — |
| `server/tests/limits.test.js` | test-source-unreviewed | same | [01](BATCH_01_REVIEW_HI.md), [07](BATCH_07_REVIEW_HI.md) |
| `server/tests/project-links.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `server/tests/recent-projects.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md), [07](BATCH_07_REVIEW_HI.md) |
| `server/tests/remote-client.test.js` | test-source-unreviewed | same | — |
| `server/tests/storage-api.test.js` | test-source-unreviewed | same | — |
| `story-novel-focus-editor.html` | source-reviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `story-novel-project-editor.html` | partial/mentioned | same | [01](BATCH_01_REVIEW_HI.md) |
| `tests/account-recent-projects.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/build-local-markdown-browser.cjs` | test-source-unreviewed | same | — |
| `tests/build-storage-browser-harness.cjs` | test-source-unreviewed | same | — |
| `tests/cloud-batch-promotion.test.js` | test-source-unreviewed | same | [06](BATCH_06_REVIEW_HI.md) |
| `tests/cloud-home-visibility.test.js` | test-source-unreviewed | same | [08](BATCH_08_REVIEW_HI.md) |
| `tests/cloud-merge-performance.test.js` | test-source-unreviewed | same | — |
| `tests/database-profile-resume.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/document-opening.test.js` | test-source-unreviewed | same | — |
| `tests/draft-batch-promotion.test.js` | test-source-unreviewed | same | [06](BATCH_06_REVIEW_HI.md) |
| `tests/draft-merge-safety.test.js` | test-source-unreviewed | same | [06](BATCH_06_REVIEW_HI.md) |
| `tests/draft-operation-progress.test.js` | test-source-unreviewed | same | [06](BATCH_06_REVIEW_HI.md) |
| `tests/editor-startup-failure.test.js` | test-source-unreviewed | same | [01](BATCH_01_REVIEW_HI.md) |
| `tests/editor-startup-skeleton.test.js` | test-source-unreviewed | same | [01](BATCH_01_REVIEW_HI.md), [04](BATCH_04_REVIEW_HI.md) |
| `tests/editor-working-copy.test.js` | test-source-unreviewed | same | [02](BATCH_02_REVIEW_HI.md), [04](BATCH_04_REVIEW_HI.md) |
| `tests/fixtures/local-markdown-browser.html` | test-source-unreviewed | same | — |
| `tests/folder-sync-performance.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/folder-upload-selection.test.js` | test-source-unreviewed | same | — |
| `tests/hindi-dependent-input.test.js` | test-source-unreviewed | same | [04](BATCH_04_REVIEW_HI.md) |
| `tests/library-link-disconnect.test.js` | test-source-unreviewed | same | — |
| `tests/library-transfers.test.js` | test-source-unreviewed | same | — |
| `tests/linked-editor-status.test.js` | test-source-unreviewed | same | — |
| `tests/linked-folder-cloud-only.test.js` | test-source-unreviewed | same | — |
| `tests/linked-project-navigation.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/linked-review-gate.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/linked-review-model.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/linked-review-verification.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/local-account-selection.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/local-file-opening.test.js` | test-source-unreviewed | same | [08](BATCH_08_REVIEW_HI.md) |
| `tests/local-file-removal.test.js` | test-source-unreviewed | same | — |
| `tests/local-file-word-count.test.js` | test-source-unreviewed | same | [04](BATCH_04_REVIEW_HI.md) |
| `tests/local-files.test.js` | test-source-unreviewed | same | — |
| `tests/local-folder-adapter.test.js` | test-source-unreviewed | same | [02](BATCH_02_REVIEW_HI.md) |
| `tests/local-markdown.test.js` | test-source-unreviewed | same | — |
| `tests/merge-snapshot-options.test.js` | test-source-unreviewed | same | [06](BATCH_06_REVIEW_HI.md) |
| `tests/naming-category-normalization.test.js` | test-source-unreviewed | same | [05](BATCH_05_REVIEW_HI.md) |
| `tests/naming-scan-execution.test.js` | test-source-unreviewed | same | [05](BATCH_05_REVIEW_HI.md) |
| `tests/naming-scoped-scan.test.js` | test-source-unreviewed | same | [05](BATCH_05_REVIEW_HI.md) |
| `tests/paragraph-model.test.js` | test-source-unreviewed | same | [04](BATCH_04_REVIEW_HI.md) |
| `tests/part-details-action-height.test.js` | test-source-unreviewed | same | [05](BATCH_05_REVIEW_HI.md), [08](BATCH_08_REVIEW_HI.md) |
| `tests/profile-workspace-unlink.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/project-data.test.js` | test-source-unreviewed | same | — |
| `tests/project-handle-storage.test.js` | test-source-unreviewed | same | [02](BATCH_02_REVIEW_HI.md) |
| `tests/project-library-actions.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/project-library-groups.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/project-library.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/project-repository.test.js` | test-source-unreviewed | same | — |
| `tests/project-session.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md) |
| `tests/project-startup-restore.test.js` | test-source-unreviewed | same | [01](BATCH_01_REVIEW_HI.md), [02](BATCH_02_REVIEW_HI.md) |
| `tests/project-tabs.test.js` | test-source-unreviewed | same | [03](BATCH_03_REVIEW_HI.md), [08](BATCH_08_REVIEW_HI.md) |
| `tests/remote-adapter.test.js` | test-source-unreviewed | same | [07](BATCH_07_REVIEW_HI.md) |
| `tests/remote-ordering.test.js` | test-source-unreviewed | same | — |
| `tests/run-storage-browser-test.cjs` | test-source-unreviewed | same | — |
| `tests/storage-contracts.test.js` | test-source-unreviewed | same | [02](BATCH_02_REVIEW_HI.md) |
| `tests/storage-integration.test.js` | test-source-unreviewed | same | [02](BATCH_02_REVIEW_HI.md) |
| `tests/workspace-folder-selection.test.js` | test-source-unreviewed | same | — |

## प्रारंभिक code inventory से अलग supporting files

- `server/package.json` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `server/package-lock.json` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `server/compose.yaml` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch01.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch02.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch03.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch04.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch05.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch06.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch07.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-batch08.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-coverage.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।
- `scripts/refinement-inventory.mjs` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।

## Findings index

सभी findings खुले हैं जब तक उनके batch record में verified resolution न जुड़े। Repeated themes को deduplicate करके ही fixes estimate करें।

- [B01-R3-01](BATCH_01_REVIEW_HI.md): startup docs वर्तमान architecture से पीछे हैं
- [B01-R3-02](BATCH_01_REVIEW_HI.md): origin hostname और whitespace पर निर्भर configuration
- [B01-R3-03](BATCH_01_REVIEW_HI.md): valid JSON `null` login पर 500
- [B01-R3-04](BATCH_01_REVIEW_HI.md): schema readiness में केवल maximum version
- [B01-R3-05](BATCH_01_REVIEW_HI.md): listen failures पर database cleanup स्पष्ट नहीं
- [B01-R3-06](BATCH_01_REVIEW_HI.md): CLI/configuration के दो अलग env flows
- [B01-R1-01](BATCH_01_REVIEW_HI.md): हटाने के लिए कोई सुरक्षित candidate मंजूर नहीं
- [B01-R2-01](BATCH_01_REVIEW_HI.md): credential hashing consolidation की सीमा
- [B01-R3-07](BATCH_01_REVIEW_HI.md): Home boot में बाद की स्वतंत्र operations क्रमबद्ध हैं
- [B02-R3-01](BATCH_02_REVIEW_HI.md): failed draft metadata read पर rewrite
- [B02-R3-02](BATCH_02_REVIEW_HI.md): handle deletion lifecycle अधूरा
- [B02-R3-03](BATCH_02_REVIEW_HI.md): numeric settings में null fallback को bypass करता है
- [B02-R3-04](BATCH_02_REVIEW_HI.md): import/promote conclusion scope में identity collision संभव
- [B02-R3-05](BATCH_02_REVIEW_HI.md): settings save atomic नहीं है
- [B02-R3-06](BATCH_02_REVIEW_HI.md): manifest disk/cache/runtime success boundaries अलग हैं
- [B02-R2-01](BATCH_02_REVIEW_HI.md): file writer fallback का cleanup contract अलग
- [B02-R2-02](BATCH_02_REVIEW_HI.md): formatting/settings persistence की कई परतें
- [B02-R1-01](BATCH_02_REVIEW_HI.md): कोई सुरक्षित deletion नहीं
- [B03-R3-01](BATCH_03_REVIEW_HI.md): move/delete guard sibling editor नहीं देखता
- [B03-R3-02](BATCH_03_REVIEW_HI.md): malformed saved tabs startup तोड़ सकते हैं
- [B03-R3-03](BATCH_03_REVIEW_HI.md): borrowed lease heartbeat loss का immediate notification नहीं
- [B03-R3-04](BATCH_03_REVIEW_HI.md): local identity check open queue रोक सकता है
- [B03-R3-05](BATCH_03_REVIEW_HI.md): pending recents payload validation असमान
- [B03-R2-01](BATCH_03_REVIEW_HI.md): project identity APIs के लिए साझा contract चाहिए
- [B03-R1-01](BATCH_03_REVIEW_HI.md): deletion का कोई सुरक्षित candidate नहीं
- [B04-R3-01](BATCH_04_REVIEW_HI.md): NFC normalization के बाद caret का पुराना UTF-16 offset
- [B04-R3-02](BATCH_04_REVIEW_HI.md): delayed composition completion में document identity guard नहीं
- [B04-R3-03](BATCH_04_REVIEW_HI.md): failed undo/redo restore पर index rollback नहीं
- [B04-R3-04](BATCH_04_REVIEW_HI.md): worker entity decoder invalid Unicode scalar पर task fail करता है
- [B04-R3-05](BATCH_04_REVIEW_HI.md): synchronous postMessage failure की pending cleanup delayed
- [B04-R3-06](BATCH_04_REVIEW_HI.md): save flush में await के बाद ownership follow-up आवश्यक
- [B04-R2-01](BATCH_04_REVIEW_HI.md): text conversion और fallback parity
- [B04-R1-01](BATCH_04_REVIEW_HI.md): कोई removal मंजूर नहीं
- [B05-R3-01](BATCH_05_REVIEW_HI.md): project-details fact edits का dedicated writer उपलब्ध नहीं
- [B05-R3-02](BATCH_05_REVIEW_HI.md): mentions cache content/name freshness नहीं जाँचता
- [B05-R3-03](BATCH_05_REVIEW_HI.md): Names/Facts refresh पुराने in-memory documents से scan करता है
- [B05-R3-04](BATCH_05_REVIEW_HI.md): canonical Unicode equivalence matcher में नहीं
- [B05-R3-05](BATCH_05_REVIEW_HI.md): optional scan-memory open failure के बाद retry नहीं
- [B05-R2-01](BATCH_05_REVIEW_HI.md): details और naming matcher के semantics अलग
- [B05-R3-06](BATCH_05_REVIEW_HI.md): source guard local folder identity नहीं पकड़ता, caller guard बचाव करता है
- [B05-R1-01](BATCH_05_REVIEW_HI.md): कोई safe removal candidate मंजूर नहीं
- [B06-R3-01](BATCH_06_REVIEW_HI.md): raw import में source project ownership guard नहीं
- [B06-R3-02](BATCH_06_REVIEW_HI.md): raw import partial durable failure को पूर्ण rollback की तरह ले सकता है
- [B06-R3-03](BATCH_06_REVIEW_HI.md): DOCX ZIP local header bounds validation अधूरी
- [B06-R3-04](BATCH_06_REVIEW_HI.md): DOCX expansion पर explicit size budget नहीं
- [B06-R3-05](BATCH_06_REVIEW_HI.md): split boundary punctuation को अगले भाग में छोड़ सकती है
- [B06-R3-06](BATCH_06_REVIEW_HI.md): promotion journal प्रारंभिक write failure recovery अस्पष्ट
- [B06-R2-01](BATCH_06_REVIEW_HI.md): simple/advanced/cloud import commit contracts अलग
- [B06-R1-01](BATCH_06_REVIEW_HI.md): removal मंजूर नहीं
- [B07-R3-01](BATCH_07_REVIEW_HI.md): blocked project पर shared authorization guard नहीं
- [B07-R3-02](BATCH_07_REVIEW_HI.md): managed account record गायब हो तो existing session allowed
- [B07-R3-03](BATCH_07_REVIEW_HI.md): invalid server JSON shape HTTP error को network failure बनाती है
- [B07-R3-04](BATCH_07_REVIEW_HI.md): malformed profile row whole list रोकता है
- [B07-R3-05](BATCH_07_REVIEW_HI.md): staging commit दो transaction boundaries में है
- [B07-R3-06](BATCH_07_REVIEW_HI.md): linked recovery identity केवल projectId से validate
- [B07-R2-01](BATCH_07_REVIEW_HI.md): duplicate transactions/identity helpers intentional contexts में हैं
- [B07-R1-01](BATCH_07_REVIEW_HI.md): safe removal मंजूर नहीं
- [B08-R3-01](BATCH_08_REVIEW_HI.md): AI overview cached projects का डेटा मिला सकता है
- [B08-R3-02](BATCH_08_REVIEW_HI.md): AI audit परिणाम hard-coded simulation हैं
- [B08-R3-03](BATCH_08_REVIEW_HI.md): News local-folder save failure को cloud-pending बताता है
- [B08-R3-04](BATCH_08_REVIEW_HI.md): News workspace read errors missing data जैसा fallback देते हैं
- [B08-R2-01](BATCH_08_REVIEW_HI.md): CSS duplicate fallbacks और cascade intentional हैं
- [B08-R3-05](BATCH_08_REVIEW_HI.md): CSS/browser regression coverage सीमित है
- [B08-R1-01](BATCH_08_REVIEW_HI.md): कोई safe deletion मंजूर नहीं
