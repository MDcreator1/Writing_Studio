# लेखक मंच — PROJECT

लेखक मंच में Home/library, Story/Novel और Focus editors, NewsDesk, Project Details, Local File/Markdown और AI prototype हैं। Browser classic scripts और workers चलाता है। Folder JSON/TXT local projects के durable records हैं। IndexedDB में folder handles, pending edits और recovery भी रहते हैं। Database mode Node/PostgreSQL API का उपयोग करता है। Linked mode folder और cloud के बीच identity, revisions और review रखता है।

[Batch 17: verified commands, dependencies और test harness](docs/refinement/BATCH_17_REVIEW_HI.md) · [Review ledger](docs/refinement/WORK_LEDGER_HI.md)

नीचे हर फ़ाइल का system उसके section से मिलता है। भूमिका filename, source symbols या test names से निकाली गई है। Symbol examples की संख्या subsystem count नहीं है। Batch links में filename references भी शामिल हैं। पूरी source समीक्षा या verified system count का दर्जा केवल उपलब्ध evidence पर निर्भर है। Browser, native I/O और live PostgreSQL coverage अलग रहती है।

## प्रति-फ़ाइल रजिस्टर

**245 फ़ाइलें।** मूल inventory की 0 फ़ाइलें गायब और 0 source hashes बदले मिले।

### Page entry (7)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [ai-agents.html](ai-agents.html) | HTML entry/template ai agents | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [home.html](home.html) | HTML entry/template home | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [local-file-editor.html](local-file-editor.html) | HTML entry/template local file editor | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [news-article-editor.html](news-article-editor.html) | HTML entry/template news article editor | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [project-details.html](project-details.html) | HTML entry/template project details | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [story-novel-focus-editor.html](story-novel-focus-editor.html) | HTML entry/template story novel focus editor | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [story-novel-project-editor.html](story-novel-project-editor.html) | HTML entry/template story novel project editor | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |

### ai-agents (2)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [ai-agents.css](assets/pages/ai-agents/css/ai-agents.css) | Styles ai agents | Structural inventory. Visual and runtime checks open.  |
| [ai-agents.js](assets/pages/ai-agents/js/ai-agents.js) | Module/config ai agents — initAIAgentsStudio, loadProjectStorageData, renderHeaderMetrics | Targeted evidence or reference. Remaining paths open. [08](docs/refinement/BATCH_08_REVIEW_HI.md) |

### home (12)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [00-home-page.css](assets/pages/home/css/00-home-page.css) | Styles home page | Structural inventory. Visual and runtime checks open.  |
| [01-home-responsive.css](assets/pages/home/css/01-home-responsive.css) | Styles home responsive | Structural inventory. Visual and runtime checks open.  |
| [00-home-page.js](assets/pages/home/js/00-home-page.js) | Module/config home page — applyHomeDarkMode, toggleDark, saveToStorage | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [01-home-responsive.js](assets/pages/home/js/01-home-responsive.js) | Module/config home responsive — syncVisibleViewport | Full source recorded. Runtime gaps in reports.  |
| [00-home-overview-utils.js](assets/pages/home/js/overview/00-home-overview-utils.js) | Module/config home overview utils — overviewEscape, overviewAttrs, homeOverviewAction | Catalogued. Semantic review open.  |
| [01-story-writing-overview.js](assets/pages/home/js/overview/01-story-writing-overview.js) | Module/config story writing overview | Catalogued. Semantic review open.  |
| [02-novel-writing-overview.js](assets/pages/home/js/overview/02-novel-writing-overview.js) | Module/config novel writing overview | Catalogued. Semantic review open.  |
| [03-news-article-overview.js](assets/pages/home/js/overview/03-news-article-overview.js) | Module/config news article overview | Catalogued. Semantic review open.  |
| [04-essay-longform-overview.js](assets/pages/home/js/overview/04-essay-longform-overview.js) | Module/config essay longform overview | Catalogued. Semantic review open.  |
| [05-poetry-overview.js](assets/pages/home/js/overview/05-poetry-overview.js) | Module/config poetry overview | Catalogued. Semantic review open.  |
| [06-screenplay-overview.js](assets/pages/home/js/overview/06-screenplay-overview.js) | Module/config screenplay overview | Catalogued. Semantic review open.  |
| [temporary-home-overview-panel.html](assets/pages/home/temporary-home-overview-panel.html) | HTML entry/template temporary home overview panel | Structural inventory. Visual and runtime checks open.  |

### news-article-editor (2)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [00-news-editor.css](assets/pages/news-article-editor/css/00-news-editor.css) | Styles news editor | Structural inventory. Visual and runtime checks open.  |
| [00-news-editor.js](assets/pages/news-article-editor/js/00-news-editor.js) | Module/config news editor — newsEscape, icon, makeId | Targeted evidence or reference. Remaining paths open. [08](docs/refinement/BATCH_08_REVIEW_HI.md) |

### project-details (5)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [00-project-details.css](assets/pages/project-details/css/00-project-details.css) | Styles project details | Structural inventory. Visual and runtime checks open.  |
| [00a-details-foundation-documents.js](assets/pages/project-details/js/00a-details-foundation-documents.js) | Module/config details foundation documents — projectDetailsJson, projectDetailsStoredJson, projectDetailsClampNumber | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [00b-details-document-names.js](assets/pages/project-details/js/00b-details-document-names.js) | Module/config details document names — projectDetailsRenderDocumentInfoBlock, projectDetailsRenderDetailSelector, projectDetailsRenderAttachedNamesBlock | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [00c-details-facts-graphs.js](assets/pages/project-details/js/00c-details-facts-graphs.js) | Module/config details facts graphs — projectDetailsRenderFactControlBar, projectDetailsApplyFactSort, projectDetailsToggleFactSortDirection | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [00d-details-tabs-browsers.js](assets/pages/project-details/js/00d-details-tabs-browsers.js) | Module/config details tabs browsers — refreshProjectDetailsSection, refreshProjectDetailsActiveSection, initProjectDetailsGraphView | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |

### story-novel-project-editor (55)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [00-editor-layout.css](assets/pages/story-novel-project-editor/css/00-editor-layout.css) | Styles editor layout | Structural inventory. Visual and runtime checks open.  |
| [01-floating-tools.css](assets/pages/story-novel-project-editor/css/01-floating-tools.css) | Styles floating tools | Structural inventory. Visual and runtime checks open.  |
| [02-side-panels.css](assets/pages/story-novel-project-editor/css/02-side-panels.css) | Styles side panels | Structural inventory. Visual and runtime checks open.  |
| [03-focus-responsive.css](assets/pages/story-novel-project-editor/css/03-focus-responsive.css) | Styles focus responsive | Structural inventory. Visual and runtime checks open.  |
| [04-advanced-draft-promote.css](assets/pages/story-novel-project-editor/css/04-advanced-draft-promote.css) | Styles advanced draft promote | Structural inventory. Visual and runtime checks open.  |
| [05-text-import.css](assets/pages/story-novel-project-editor/css/05-text-import.css) | Styles text import | Structural inventory. Visual and runtime checks open.  |
| [06-advanced-editor-settings.css](assets/pages/story-novel-project-editor/css/06-advanced-editor-settings.css) | Styles advanced editor settings | Structural inventory. Visual and runtime checks open.  |
| [07-advanced-word-editing.css](assets/pages/story-novel-project-editor/css/07-advanced-word-editing.css) | Styles advanced word editing | Structural inventory. Visual and runtime checks open.  |
| [08-mobile-floating-panels.css](assets/pages/story-novel-project-editor/css/08-mobile-floating-panels.css) | Styles mobile floating panels | Structural inventory. Visual and runtime checks open.  |
| [09-mobile-settings.css](assets/pages/story-novel-project-editor/css/09-mobile-settings.css) | Styles mobile settings | Structural inventory. Visual and runtime checks open.  |
| [00-hindi-unicode-input.js](assets/pages/story-novel-project-editor/js/00-hindi-unicode-input.js) | Module/config hindi unicode input — isCodePointInRange, isDevanagariChar, isDevanagariBaseConsonant | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) [11](docs/refinement/BATCH_11_REVIEW_HI.md) |
| [00a-chapter-sidebar-data.js](assets/pages/story-novel-project-editor/js/00a-chapter-sidebar-data.js) | Module/config chapter sidebar data — initializeChapterSidebarDataModule, loadProjectData, renderProjectData | Catalogued. Semantic review open.  |
| [00b-workspace-section-loader.js](assets/pages/story-novel-project-editor/js/00b-workspace-section-loader.js) | Module/config workspace section loader — initializeWorkspaceSectionLoader, reset, ensureOnce | Catalogued. Semantic review open.  |
| [00c-facts-panel-data.js](assets/pages/story-novel-project-editor/js/00c-facts-panel-data.js) | Module/config facts panel data — initializeFactsPanelDataModule, readDedicatedFacts, readLegacyManifestFacts | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [00d-first-project-open-repair.js](assets/pages/story-novel-project-editor/js/00d-first-project-open-repair.js) | Module/config first project open repair — initializeFirstProjectOpenMismatchRepair, begin, repairDocument | Catalogued. Semantic review open.  |
| [00e-initial-rendering-store.js](assets/pages/story-novel-project-editor/js/00e-initial-rendering-store.js) | Module/config initial rendering store — initializeInitialRenderingStore, occurrenceNameSignature, rememberChapterNamingOccurrences | Catalogued. Semantic review open.  |
| [00f-rendering-snapshot-tools.js](assets/pages/story-novel-project-editor/js/00f-rendering-snapshot-tools.js) | Module/config rendering snapshot tools — initializeRenderingSnapshotTools, clampInteger, normalizedScope | Catalogued. Semantic review open.  |
| [00fa-naming-scan-policy.js](assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js) | Module/config naming scan policy — settings, groups, plan | Full source recorded. Runtime gaps in reports. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [00fb-naming-scan-memory.js](assets/pages/story-novel-project-editor/js/00fb-naming-scan-memory.js) | Module/config naming scan memory — openDatabase, cloudStore, create | Full source recorded. Runtime gaps in reports. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [01a-editor-foundation-history.js](assets/pages/story-novel-project-editor/js/01a-editor-foundation-history.js) | Module/config editor foundation history — searchIconSvg, lmChevronIcon, lmChevronSpan | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [01b-history-auto-scroll.js](assets/pages/story-novel-project-editor/js/01b-history-auto-scroll.js) | Module/config history auto scroll — restoreEditorHistorySnapshot, undoEditorHistory, redoEditorHistory | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) [11](docs/refinement/BATCH_11_REVIEW_HI.md) |
| [01c-auto-scroll-find.js](assets/pages/story-novel-project-editor/js/01c-auto-scroll-find.js) | Module/config auto scroll find — positionEditorAutoScrollBandMarkers, positionEditorAutoScrollDepthMarker, scheduleEditorAutoScrollDepthMarkerReposition | Targeted evidence or reference. Remaining paths open. [11](docs/refinement/BATCH_11_REVIEW_HI.md) |
| [01d-editor-init-chapters.js](assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js) | Module/config editor init chapters — init, initPasteCopyRangeListeners, saveEditorNavigationToStorage | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [01e-chapter-parts.js](assets/pages/story-novel-project-editor/js/01e-chapter-parts.js) | Module/config chapter parts — materializeChapterEditDraftForChange, cleanupChapterEditDraftIfUnchanged, cleanupActiveChapterEditDraftIfUnchanged | Catalogued. Semantic review open.  |
| [01f-drafts-management.js](assets/pages/story-novel-project-editor/js/01f-drafts-management.js) | Module/config drafts management — switchTrashDraft, hidePartHoverPreview, showPartHoverPreview | Catalogued. Semantic review open.  |
| [01g-trash-drafts-virtualization.js](assets/pages/story-novel-project-editor/js/01g-trash-drafts-virtualization.js) | Module/config trash drafts virtualization — renderTrashDrafts, applyDraftBoxSaveIndicatorState, setDraftBoxSaveIndicator | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) [11](docs/refinement/BATCH_11_REVIEW_HI.md) |
| [01h-virtual-editor-pipeline.js](assets/pages/story-novel-project-editor/js/01h-virtual-editor-pipeline.js) | Module/config virtual editor pipeline — renderVirtualEditorTextValue, queueVirtualEditorPatchBatch, virtualEditorDocumentKey | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [01i-draft-promote-smart-clipboard.js](assets/pages/story-novel-project-editor/js/01i-draft-promote-smart-clipboard.js) | Module/config draft promote smart clipboard — openDraftMergePanel, buildDraftMerge, confirmDraftMerge | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [01ia-draft-operation-progress.js](assets/pages/story-novel-project-editor/js/01ia-draft-operation-progress.js) | Module/config draft operation progress — initializeDraftProgress, step, run | Catalogued. Semantic review open.  |
| [02a-find-replace-core.js](assets/pages/story-novel-project-editor/js/02a-find-replace-core.js) | Module/config find replace core — isNodeInsideEditor, rememberEditorSelection, isValidEditorFormattingRange | Catalogued. Semantic review open.  |
| [02b-editor-formatting-ai.js](assets/pages/story-novel-project-editor/js/02b-editor-formatting-ai.js) | Module/config editor formatting ai — applyDockSpacingPreviewToSelection, applyDockSpacingPreviewToEditor, previewDockSpacing | Catalogued. Semantic review open.  |
| [02c-find-results-word-editing.js](assets/pages/story-novel-project-editor/js/02c-find-results-word-editing.js) | Module/config find results word editing — refreshFindResultsFromOpenQuery, updateFindMatchCount, renderFindMarkerRail | Catalogued. Semantic review open.  |
| [02d-side-info-scroll-thumbs.js](assets/pages/story-novel-project-editor/js/02d-side-info-scroll-thumbs.js) | Module/config side info scroll thumbs — initializeSideInformationScrollThumbs, scrollThumbInsets, clearHideTimer | Catalogued. Semantic review open.  |
| [03a-naming-panel-core.js](assets/pages/story-novel-project-editor/js/03a-naming-panel-core.js) | Module/config naming panel core — normalizeSimilarNameValue, renderNamingSimilarNames, setNamingSimilarNameInputOpen | Targeted evidence or reference. Remaining paths open. [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [03aa-naming-deep-scan-source.js](assets/pages/story-novel-project-editor/js/03aa-naming-deep-scan-source.js) | Module/config naming deep scan source — initNamingDeepScanSource, readDocumentSource, buildTextIndex | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [03b-naming-categories-search.js](assets/pages/story-novel-project-editor/js/03b-naming-categories-search.js) | Module/config naming categories search — showAllNamingCategories, updateShowAllCategoriesBtnVisibility, closeCategoryActionPanel | Catalogued. Semantic review open.  |
| [03c-naming-deep-scan-facts.js](assets/pages/story-novel-project-editor/js/03c-naming-deep-scan-facts.js) | Module/config naming deep scan facts — namingDuplicateStableValue, namingDuplicateValueKey, namingDuplicateFieldValue | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [03d-naming-category-sort.js](assets/pages/story-novel-project-editor/js/03d-naming-category-sort.js) | Module/config naming category sort — prepareNamingCategoryOccurrenceOrder, getEntryTime, namingEntryFirstAppearanceChapterNo | Catalogued. Semantic review open.  |
| [03e-name-detail-aliases.js](assets/pages/story-novel-project-editor/js/03e-name-detail-aliases.js) | Module/config name detail aliases — renderNameDetailSimilarNames | Catalogued. Semantic review open.  |
| [03f-naming-portable-transfer.js](assets/pages/story-novel-project-editor/js/03f-naming-portable-transfer.js) | Module/config naming portable transfer — namingPortableText, namingPortableKey, namingPortableAliases | Targeted evidence or reference. Remaining paths open. [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [03g-tablet-side-panel.js](assets/pages/story-novel-project-editor/js/03g-tablet-side-panel.js) | Module/config tablet side panel — setOpen, positionPanel | Catalogued. Semantic review open.  |
| [03h-story-title-fit.js](assets/pages/story-novel-project-editor/js/03h-story-title-fit.js) | Module/config story title fit — fitTitle, scheduleFit | Catalogued. Semantic review open.  |
| [03i-mobile-save-status.js](assets/pages/story-novel-project-editor/js/03i-mobile-save-status.js) | Module/config mobile save status — placeStatus | Catalogued. Semantic review open.  |
| [03j-mobile-chapters-panel.js](assets/pages/story-novel-project-editor/js/03j-mobile-chapters-panel.js) | Module/config mobile chapters panel — syncButton, positionPanel, setOpen | Catalogued. Semantic review open.  |
| [03k-mobile-story-title.js](assets/pages/story-novel-project-editor/js/03k-mobile-story-title.js) | Module/config mobile story title — syncTitle, updateLayout | Catalogued. Semantic review open.  |
| [03l-mobile-chapter-tabs.js](assets/pages/story-novel-project-editor/js/03l-mobile-chapter-tabs.js) | Module/config mobile chapter tabs — selectSection, updateLayout | Catalogued. Semantic review open.  |
| [03m-mobile-floating-panels.js](assets/pages/story-novel-project-editor/js/03m-mobile-floating-panels.js) | Module/config mobile floating panels — discover, positionDockMenus, fit | Catalogued. Semantic review open.  |
| [03n-mobile-editor-presentation.js](assets/pages/story-novel-project-editor/js/03n-mobile-editor-presentation.js) | Module/config mobile editor presentation — cancelReveal, scrollState, mobileHeaderActive | Catalogued. Semantic review open.  |
| [04-editor-boot.js](assets/pages/story-novel-project-editor/js/04-editor-boot.js) | Module/config editor boot | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [05-advanced-draft-promote.js](assets/pages/story-novel-project-editor/js/05-advanced-draft-promote.js) | Module/config advanced draft promote — advancedPromoteCopy, advancedPromoteIcon, advancedPromoteNormalizedText | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [05a-advanced-import-splitting.js](assets/pages/story-novel-project-editor/js/05a-advanced-import-splitting.js) | Module/config advanced import splitting — advancedImportCustomWordRegex, advancedImportCustomSplit, advancedImportAutoSplit | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [05b-text-import-progress.js](assets/pages/story-novel-project-editor/js/05b-text-import-progress.js) | Module/config text import progress — initializeTextImportProgress, openProgress, apply | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [06-text-import.js](assets/pages/story-novel-project-editor/js/06-text-import.js) | Module/config text import — ensureTextImportModal, textImportWordCount, textImportActionMinimumWords | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [editor-html-bridge-worker.js](assets/pages/story-novel-project-editor/js/editor-html-bridge-worker.js) | Module/config editor html bridge worker — escapeHTML, plainTextToHTML, sanitizeEditorHTML | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [editor-processing-worker.js](assets/pages/story-novel-project-editor/js/editor-processing-worker.js) | Module/config editor processing worker — decodeEntities, escapeHTML, plainTextToHTML | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) [11](docs/refinement/BATCH_11_REVIEW_HI.md) |

### Shared UI / CSS (11)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [00-base.css](assets/shared/css/00-base.css) | Styles base | Structural inventory. Visual and runtime checks open.  |
| [01-find-modals.css](assets/shared/css/01-find-modals.css) | Styles find modals | Structural inventory. Visual and runtime checks open.  |
| [99-theme-overrides.css](assets/shared/css/99-theme-overrides.css) | Styles theme overrides | Targeted evidence or reference. Remaining paths open. [08](docs/refinement/BATCH_08_REVIEW_HI.md) |
| [cloud-login.css](assets/shared/css/cloud-login.css) | Styles cloud login | Structural inventory. Visual and runtime checks open.  |
| [document-naming-opening.css](assets/shared/css/document-naming-opening.css) | Styles document naming opening | Structural inventory. Visual and runtime checks open.  |
| [document-opening.css](assets/shared/css/document-opening.css) | Styles document opening | Structural inventory. Visual and runtime checks open.  |
| [editor-startup-skeleton.css](assets/shared/css/editor-startup-skeleton.css) | Styles editor startup skeleton | Structural inventory. Visual and runtime checks open.  |
| [linked-review.css](assets/shared/css/linked-review.css) | Styles linked review | Structural inventory. Visual and runtime checks open.  |
| [local-file-project.css](assets/shared/css/local-file-project.css) | Styles local file project | Structural inventory. Visual and runtime checks open.  |
| [overflow-labels.css](assets/shared/css/overflow-labels.css) | Styles overflow labels | Structural inventory. Visual and runtime checks open.  |
| [project-tabs.css](assets/shared/css/project-tabs.css) | Styles project tabs | Structural inventory. Visual and runtime checks open.  |

### Shared UI / editor (15)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [00-icon-registry.js](assets/shared/js/00-icon-registry.js) | Module/config icon registry — withSvgClass, lmIcon, svgNodeFromHtml | Catalogued. Semantic review open.  |
| [01-shortcut-tooltips.js](assets/shared/js/01-shortcut-tooltips.js) | Module/config shortcut tooltips — shortcutTooltipElement, shortcutTooltipTargetFromEvent, suppressShortcutNativeTitle | Catalogued. Semantic review open.  |
| [02-floating-panel-focus-return.js](assets/shared/js/02-floating-panel-focus-return.js) | Module/config floating panel focus return — focusPanelNumber, focusPanelPositionKey, focusPanelPositionConfig | Catalogued. Semantic review open.  |
| [03-theme-controller.js](assets/shared/js/03-theme-controller.js) | Module/config theme controller — idToAliasClass, syncElementIdClasses, syncIdClasses | Catalogued. Semantic review open.  |
| [05-floating-panel-positions.js](assets/shared/js/05-floating-panel-positions.js) | Module/config floating panel positions — panelNumber, resolvePanelPositionKey, isPanelPositionConfigExcluded | Catalogued. Semantic review open.  |
| [06ab-editor-startup-skeleton.js](assets/shared/js/06ab-editor-startup-skeleton.js) | Module/config editor startup skeleton — reveal, ready, complete | Catalogued. Semantic review open.  |
| [06ac-document-opening.js](assets/shared/js/06ac-document-opening.js) | Module/config document opening — clearNaming, beginNaming, begin | Catalogued. Semantic review open.  |
| [06ad-overflow-labels.js](assets/shared/js/06ad-overflow-labels.js) | Module/config overflow labels — stop, start | Catalogued. Semantic review open.  |
| [06b-workspace-restore-autosave.js](assets/shared/js/06b-workspace-restore-autosave.js) | Module/config workspace restore autosave — restoreProjectFromWorkspaceFolder, ensureGuestWorkspaceContext, restoreLocalProject | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [06c-workspace-library-settings.js](assets/shared/js/06c-workspace-library-settings.js) | Module/config workspace library settings — workspaceProjectManifestSummaries, workspaceStoryTitleExists, setStoryLibraryPanel | Targeted evidence or reference. Remaining paths open. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [06ca-library-transfers.js](assets/shared/js/06ca-library-transfers.js) | Module/config library transfers — initializeLibraryTransfers, stylePanelClose, offerCloseEditor | Catalogued. Semantic review open.  |
| [06d-editor-paste-settings.js](assets/shared/js/06d-editor-paste-settings.js) | Module/config editor paste settings — togglePasteSettings, togglePasteSettingsPanel, toggleSmartPasteAutoApply | Catalogued. Semantic review open.  |
| [06f-local-folder-adapter.js](assets/shared/js/06f-local-folder-adapter.js) | Module/config local folder adapter — initializeLocalFolderAdapter, readHandleText, writeHandleText | Full source recorded. Runtime gaps in reports. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [06h-paragraph-model.js](assets/shared/js/06h-paragraph-model.js) | Module/config paragraph model — initializeParagraphModel, newId, fromText | Catalogued. Semantic review open.  |
| [06j-editor-working-copy.js](assets/shared/js/06j-editor-working-copy.js) | Module/config editor working copy — initializeEditorWorkingCopy, reconcile, create | Full source recorded. Runtime gaps in reports. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |

### Editor state / settings (5)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [04a-state-defaults-normalization.js](assets/shared/js/04a-state-defaults-normalization.js) | Module/config state defaults normalization — hasActiveStory, editorFileGapHTML, createEditorParagraphGapNode | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [04b-editor-document-state.js](assets/shared/js/04b-editor-document-state.js) | Module/config editor document state — ensureChapters, parseSavedEditorIndex, syncSidebarWithRestoredEditorTarget | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [05a-editor-advanced-config.js](assets/shared/js/05a-editor-advanced-config.js) | Module/config editor advanced config — lmEditorAdvancedExplanationLanguage, lmEditorAdvancedExplanation, advancedEditorRiskColor | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [05aa-advanced-import-promote-settings.js](assets/shared/js/05aa-advanced-import-promote-settings.js) | Module/config advanced import promote settings — initializeAdvancedImportPromoteSettings, safeParse, clampWords | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [05b-advanced-word-editing.js](assets/shared/js/05b-advanced-word-editing.js) | Module/config advanced word editing — initializeAdvancedWordEditingModule, escapeHTML, escapeAttribute | Catalogued. Semantic review open.  |

### Naming (2)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [04aa-naming-matcher.js](assets/shared/js/04aa-naming-matcher.js) | Module/config naming matcher — prepareText, names, create | Full source recorded. Runtime gaps in reports. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [06aa-naming-file-safety.js](assets/shared/js/06aa-naming-file-safety.js) | Module/config naming file safety — initializeNamingFileSafety, readHandleText, writeHandleText | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |

### Storage / project / sync (22)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [06a-project-storage-foundation.js](assets/shared/js/06a-project-storage-foundation.js) | Module/config project storage foundation — textToEditorHTML, storageWordCountFromText, storageWordCountFromEditorHTML | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [06e-storage-contracts.js](assets/shared/js/06e-storage-contracts.js) | Module/config storage contracts — initializeStorageContracts, normalizeMode, destinationsForMode | Catalogued. Semantic review open.  |
| [06g-project-repository.js](assets/shared/js/06g-project-repository.js) | Module/config project repository — initializeProjectRepository, forFolder, createSessionController | Targeted evidence or reference. Remaining paths open. [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [06i-working-store.js](assets/shared/js/06i-working-store.js) | Module/config working store — initializeWorkingStore, components, headerOf | Targeted evidence or reference. Remaining paths open. [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [06k-sync-identity.js](assets/shared/js/06k-sync-identity.js) | Module/config sync identity — initializeSyncIdentity, create, read | Targeted evidence or reference. Remaining paths open. [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [06l-remote-adapter.js](assets/shared/js/06l-remote-adapter.js) | Module/config remote adapter — initializeRemoteAdapter, normalizeUrl, create | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [06m-database-profiles.js](assets/shared/js/06m-database-profiles.js) | Module/config database profiles — initializeDatabaseProfiles, list, connect | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [06n-remote-workspace.js](assets/shared/js/06n-remote-workspace.js) | Module/config remote workspace — initializeRemoteWorkspace, withOrder, create | Catalogued. Semantic review open.  |
| [06o-database-editor.js](assets/shared/js/06o-database-editor.js) | Module/config database editor — initializeDatabaseEditor, active, label | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [06p-database-panel.js](assets/shared/js/06p-database-panel.js) | Module/config database panel — initializeDatabasePanel, projectLinkModes, assertProjectFolderLinked | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [06q-folder-sync.js](assets/shared/js/06q-folder-sync.js) | Module/config folder sync — initializeFolderSync, stable, lockKey | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [06r-linked-editor-status.js](assets/shared/js/06r-linked-editor-status.js) | Module/config linked editor status — linkedEditorStatus, render, sync | Catalogued. Semantic review open.  |
| [06s-project-session.js](assets/shared/js/06s-project-session.js) | Module/config project session — acquire, acquireLease, borrow | Full source recorded. Runtime gaps in reports. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [06t-project-data.js](assets/shared/js/06t-project-data.js) | Module/config project data — safeKey, preferences, restorePreferences | Targeted evidence or reference. Remaining paths open. [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [06u-linked-review-model.js](assets/shared/js/06u-linked-review-model.js) | Module/config linked review model — linkedReviewModel, canonical, edit | Catalogued. Semantic review open.  |
| [06v-linked-review.js](assets/shared/js/06v-linked-review.js) | Module/config linked review — linkedReview, isExtra, optional | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [06w-linked-review-panel.js](assets/shared/js/06w-linked-review-panel.js) | Module/config linked review panel — linkedReviewPanel, el, button | Catalogued. Semantic review open.  |
| [06w-project-tab-host.js](assets/shared/js/06w-project-tab-host.js) | Module/config project tab host — queueOpen, focusExisting, persist | Full source recorded. Runtime gaps in reports. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [06x-project-tabs.js](assets/shared/js/06x-project-tabs.js) | Module/config project tabs — initializeProjectTabs, prepareClose, refresh | Full source recorded. Runtime gaps in reports. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [06z-local-files-store.js](assets/shared/js/06z-local-files-store.js) | Module/config local files store — database, record, permission | Catalogued. Semantic review open.  |
| [06za-local-file-project.js](assets/shared/js/06za-local-file-project.js) | Module/config local file project — appendLoadingRow, beginLoading, loadingStep | Targeted evidence or reference. Remaining paths open. [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [06zb-local-markdown.js](assets/shared/js/06zb-local-markdown.js) | Module/config local markdown — inline, renderHTML, previewURL | Catalogued. Semantic review open.  |

### Developer tooling (19)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [extract_naming_contexts.mjs](scripts/extract_naming_contexts.mjs) | Module/config extract_naming_contexts — samplesFor | Catalogued. Semantic review open.  |
| [refinement-batch01.mjs](scripts/refinement-batch01.mjs) | Module/config refinement batch01 | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [refinement-batch02.mjs](scripts/refinement-batch02.mjs) | Module/config refinement batch02 — section, readDraftsDataFromProject, writeDraftsDataToProject | Targeted evidence or reference. Remaining paths open. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [refinement-batch03.mjs](scripts/refinement-batch03.mjs) | Module/config refinement batch03 | Targeted evidence or reference. Remaining paths open. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [refinement-batch04.mjs](scripts/refinement-batch04.mjs) | Module/config refinement batch04 — slice, normalizeHindiLogicalText, handleLogicalBeforeInput | Targeted evidence or reference. Remaining paths open. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [refinement-batch05.mjs](scripts/refinement-batch05.mjs) | Module/config refinement batch05 — projectDetailsNameViewModels, projectDetailsNameLatestTime | Targeted evidence or reference. Remaining paths open. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [refinement-batch06.mjs](scripts/refinement-batch06.mjs) | Module/config refinement batch06 — textImportFindZipEntry, textImportInflateRaw, advancedImportAutoSplit | Targeted evidence or reference. Remaining paths open. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [refinement-batch07.mjs](scripts/refinement-batch07.mjs) | Module/config refinement batch07 | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [refinement-batch08.mjs](scripts/refinement-batch08.mjs) | Module/config refinement batch08 — walk, loadProjectStorageData | Targeted evidence or reference. Remaining paths open. [08](docs/refinement/BATCH_08_REVIEW_HI.md) |
| [refinement-batch09.mjs](scripts/refinement-batch09.mjs) | Module/config refinement batch09 — extract, projectManifestForStorage, cacheProjectManifest | Targeted evidence or reference. Remaining paths open. [09](docs/refinement/BATCH_09_REVIEW_HI.md) |
| [refinement-batch10.mjs](scripts/refinement-batch10.mjs) | Module/config refinement batch10 — extract, manageLocalLibraryProject, readOpenedProjectHistory | Targeted evidence or reference. Remaining paths open. [10](docs/refinement/BATCH_10_REVIEW_HI.md) |
| [refinement-batch11.mjs](scripts/refinement-batch11.mjs) | Module/config refinement batch11 — extract, expandVirtualEditorForSelection, waitForVirtualEditorFullDOM | Targeted evidence or reference. Remaining paths open. [11](docs/refinement/BATCH_11_REVIEW_HI.md) |
| [refinement-batch12.mjs](scripts/refinement-batch12.mjs) | Module/config refinement batch12 — namingPortableCategoryTitle | Targeted evidence or reference. Remaining paths open. [12](docs/refinement/BATCH_12_REVIEW_HI.md) |
| [refinement-batch13.mjs](scripts/refinement-batch13.mjs) | Module/config refinement batch13 | Targeted evidence or reference. Remaining paths open. [13](docs/refinement/BATCH_13_REVIEW_HI.md) |
| [refinement-batch15.mjs](scripts/refinement-batch15.mjs) | Module/config refinement batch15 — saveNewsArticle, selectNewsWorkspaceFolder | Targeted evidence or reference. Remaining paths open. [15](docs/refinement/BATCH_15_REVIEW_HI.md) |
| [refinement-batch16.mjs](scripts/refinement-batch16.mjs) | Module/config refinement batch16 — send | Targeted evidence or reference. Remaining paths open. [16](docs/refinement/BATCH_16_REVIEW_HI.md) |
| [refinement-coverage.mjs](scripts/refinement-coverage.mjs) | Module/config refinement coverage | Catalogued. Semantic review open.  |
| [refinement-inventory.mjs](scripts/refinement-inventory.mjs) | Module/config refinement inventory — walk | Catalogued. Semantic review open.  |
| [refinement-project-register.mjs](scripts/refinement-project-register.mjs) | Module/config refinement project register — walk, system | Catalogued. Semantic review open.  |

### Backend setup / verification (4)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [compose.yaml](server/compose.yaml) | Module/config compose | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [package-lock.json](server/package-lock.json) | Module/config package lock | Catalogued. Semantic review open.  |
| [package.json](server/package.json) | Module/config package | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [verify-postgres.mjs](server/scripts/verify-postgres.mjs) | Module/config verify postgres — docker | Catalogued. Semantic review open.  |

### Database schema (11)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [001_storage.sql](server/migrations/001_storage.sql) | Migration 001_storage | Catalogued. Semantic review open.  |
| [002_staged_batches.sql](server/migrations/002_staged_batches.sql) | Migration 002_staged_batches | Catalogued. Semantic review open.  |
| [003_owner_workspaces.sql](server/migrations/003_owner_workspaces.sql) | Migration 003_owner_workspaces | Catalogued. Semantic review open.  |
| [004_render_summaries.sql](server/migrations/004_render_summaries.sql) | Migration 004_render_summaries | Catalogued. Semantic review open.  |
| [005_cloud_accounts.sql](server/migrations/005_cloud_accounts.sql) | Migration 005_cloud_accounts | Catalogued. Semantic review open.  |
| [006_workspace_folder.sql](server/migrations/006_workspace_folder.sql) | Migration 006_workspace_folder | Catalogued. Semantic review open.  |
| [007_external_projects.sql](server/migrations/007_external_projects.sql) | Migration 007_external_projects | Catalogued. Semantic review open.  |
| [008_cloud_administration.sql](server/migrations/008_cloud_administration.sql) | Migration 008_cloud_administration | Catalogued. Semantic review open.  |
| [009_project_sessions.sql](server/migrations/009_project_sessions.sql) | Migration 009_project_sessions | Catalogued. Semantic review open.  |
| [010_account_recent_projects.sql](server/migrations/010_account_recent_projects.sql) | Migration 010_account_recent_projects | Catalogued. Semantic review open.  |
| [011_project_link_modes.sql](server/migrations/011_project_link_modes.sql) | Migration 011_project_link_modes | Catalogued. Semantic review open.  |

### Server API / persistence (12)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [cloud-administration.js](server/src/cloud-administration.js) | Module/config cloud administration — cloudAdministration, transaction, configuredAccounts | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) [14](docs/refinement/BATCH_14_REVIEW_HI.md) |
| [db.js](server/src/db.js) | Module/config db — postgres, migrate | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [http.js](server/src/http.js) | Module/config http — tokenDigest, createApi, jsonBody | Targeted evidence or reference. Remaining paths open. [01](docs/refinement/BATCH_01_REVIEW_HI.md) [07](docs/refinement/BATCH_07_REVIEW_HI.md) [09](docs/refinement/BATCH_09_REVIEW_HI.md) |
| [lan.js](server/src/lan.js) | Module/config lan — createLanServer | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [migrate.js](server/src/migrate.js) | Module/config migrate | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [project-links.js](server/src/project-links.js) | Module/config project links — projectLinks | Targeted evidence or reference. Remaining paths open. [14](docs/refinement/BATCH_14_REVIEW_HI.md) |
| [project-sessions.js](server/src/project-sessions.js) | Module/config project sessions — assertProjectSession, projectSessions, session | Full source recorded. Runtime gaps in reports. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [recent-projects.js](server/src/recent-projects.js) | Module/config recent projects — recentProjects | Catalogued. Semantic review open.  |
| [staging.js](server/src/staging.js) | Module/config staging — staging, access, transaction | Full source recorded. Runtime gaps in reports. [07](docs/refinement/BATCH_07_REVIEW_HI.md) [14](docs/refinement/BATCH_14_REVIEW_HI.md) |
| [start.js](server/src/start.js) | Module/config start | Full source recorded. Runtime gaps in reports. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [storage.js](server/src/storage.js) | Module/config storage — projectInfoFields, authorize, transaction | Targeted evidence or reference. Remaining paths open. [07](docs/refinement/BATCH_07_REVIEW_HI.md) [14](docs/refinement/BATCH_14_REVIEW_HI.md) |
| [validation.js](server/src/validation.js) | Module/config validation — check, uuid, text | Catalogued. Semantic review open.  |

### Verification (61)

| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |
|---|---|---|
| [folder-complete-data.test.js](server/tests/folder-complete-data.test.js) | Checks folder complete data — linked folder round-trips settings, trash and temporary chapter drafts | Test purpose mapped. Assertions and runtime coverage vary.  |
| [limits.test.js](server/tests/limits.test.js) | Checks limits — transport limits, preflight, canonical token validation and sanitized failure | Test purpose mapped. Assertions and runtime coverage vary. [01](docs/refinement/BATCH_01_REVIEW_HI.md) [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [project-links.test.js](server/tests/project-links.test.js) | Checks project links — cloud-only detachment is persistent, owner-scoped, and preserves the project | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [recent-projects.test.js](server/tests/recent-projects.test.js) | Checks recent projects — account recents persist, isolate owners, migrate local priority, and remove history without deleting projects | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [remote-client.test.js](server/tests/remote-client.test.js) | Checks remote client — actual HTTP client: profiles, pagination, durable retry payloads and offline working copy | Test purpose mapped. Assertions and runtime coverage vary.  |
| [storage-api.test.js](server/tests/storage-api.test.js) | Checks storage api — authentication, CORS and schema capabilities / create project and enforce owner/viewer isolation | Test purpose mapped. Assertions and runtime coverage vary.  |
| [account-recent-projects.test.js](tests/account-recent-projects.test.js) | Checks account recent projects — recent projects belong to an account and server, independent of connection-profile IDs / history keeps seven most recently opened projects and combines linked cloud and folder identities | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [build-local-markdown-browser.cjs](tests/build-local-markdown-browser.cjs) | Module/config build local markdown browser | Catalogued. Semantic review open.  |
| [build-storage-browser-harness.cjs](tests/build-storage-browser-harness.cjs) | Module/config build storage browser harness — acceptCloud, serverEdit | Catalogued. Semantic review open.  |
| [cloud-batch-promotion.test.js](tests/cloud-batch-promotion.test.js) | Checks cloud batch promotion — cloud promotion commits all selected drafts and Naming maintenance in one durable transaction / duplicate batch titles fail before any draft or metadata is changed | Test purpose mapped. Assertions and runtime coverage vary. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [cloud-home-visibility.test.js](tests/cloud-home-visibility.test.js) | Checks cloud home visibility — Recent storage filters remain hidden for cloud accounts and guests / folder restoration failure leaves the cloud account active and updates Home | Test purpose mapped. Assertions and runtime coverage vary. [08](docs/refinement/BATCH_08_REVIEW_HI.md) |
| [cloud-merge-performance.test.js](tests/cloud-merge-performance.test.js) | Checks cloud merge performance — cloud copy-and-merge reads only selected text concurrently; dense ordering patches metadata without fetching other drafts / normal cloud merge preserves source order, removes only selected drafts and remaps Naming once | Test purpose mapped. Assertions and runtime coverage vary.  |
| [database-profile-resume.test.js](tests/database-profile-resume.test.js) | Checks database profile resume — simultaneous editor and tab account restoration share one connection without disconnecting each other / signing out during account restoration cannot revive the session | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [document-opening.test.js](tests/document-opening.test.js) | Checks document opening — document opening affects only the editor, rejects overlapping loaders and releases after paint | Test purpose mapped. Assertions and runtime coverage vary.  |
| [draft-batch-promotion.test.js](tests/draft-batch-promotion.test.js) | Checks draft batch promotion — multiple local drafts commit once, repair once and render once, preserving order and an unselected edit / batch promotion preserves the active selected draft text and supports raw chapters | Test purpose mapped. Assertions and runtime coverage vary. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [draft-merge-safety.test.js](tests/draft-merge-safety.test.js) | Checks draft merge safety | Test purpose mapped. Assertions and runtime coverage vary. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [draft-operation-progress.test.js](tests/draft-operation-progress.test.js) | Checks draft operation progress | Test purpose mapped. Assertions and runtime coverage vary. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [editor-startup-failure.test.js](tests/editor-startup-failure.test.js) | Checks editor startup failure — missing linked files show project recovery instead of the workspace picker or stale cached story / workspace gate requests in an editor never open the Home chooser | Test purpose mapped. Assertions and runtime coverage vary. [01](docs/refinement/BATCH_01_REVIEW_HI.md) |
| [editor-startup-skeleton.test.js](tests/editor-startup-skeleton.test.js) | Checks editor startup skeleton — startup skeletons use chapter, naming category and name-box structures and reveal independently / a saved child tab keeps placeholders until the selected ready tab is shown | Test purpose mapped. Assertions and runtime coverage vary. [01](docs/refinement/BATCH_01_REVIEW_HI.md) [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [editor-working-copy.test.js](tests/editor-working-copy.test.js) | Checks editor working copy | Test purpose mapped. Assertions and runtime coverage vary. [02](docs/refinement/BATCH_02_REVIEW_HI.md) [04](docs/refinement/BATCH_04_REVIEW_HI.md) [10](docs/refinement/BATCH_10_REVIEW_HI.md) |
| [local-markdown-browser.html](tests/fixtures/local-markdown-browser.html) | HTML entry/template local markdown browser | Structural inventory. Visual and runtime checks open.  |
| [folder-sync-performance.test.js](tests/folder-sync-performance.test.js) | Checks folder sync performance — 400-chapter background comparisons reuse unchanged bodies and hashes, while strict review rereads every file / same-named folders get independent persistent locks, and reopening the same folder retains its lock | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [folder-upload-selection.test.js](tests/folder-upload-selection.test.js) | Checks folder upload selection — Home restores the signed-in account regardless of the local project storage choice / all projects start selected; upload label follows selection and Continue ignores it | Test purpose mapped. Assertions and runtime coverage vary.  |
| [hindi-dependent-input.test.js](tests/hindi-dependent-input.test.js) | Checks hindi dependent input — typing a dependent mark at a selected word boundary cannot delete the selected text / a replacement inside the document preserves the following text and its caret | Test purpose mapped. Assertions and runtime coverage vary. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [library-link-disconnect.test.js](tests/library-link-disconnect.test.js) | Checks library link disconnect — explicit local unlink works for a previous account without deleting story data or another folder session | Test purpose mapped. Assertions and runtime coverage vary.  |
| [library-transfers.test.js](tests/library-transfers.test.js) | Checks library transfers — upload eligibility blocks another account and unreadable links / guest library rows never add cloud upload or cloud-information buttons | Test purpose mapped. Assertions and runtime coverage vary.  |
| [linked-editor-status.test.js](tests/linked-editor-status.test.js) | Checks linked editor status — cloud project uses the linked icon states without folder sync / local-only editor never probes link files or runs background cloud sync | Test purpose mapped. Assertions and runtime coverage vary.  |
| [linked-folder-cloud-only.test.js](tests/linked-folder-cloud-only.test.js) | Checks linked folder cloud only — Cloud Only persists before removing browser links and works without folder permission / failed cloud detachment preserves browser links and resumes the paused sync session | Test purpose mapped. Assertions and runtime coverage vary.  |
| [linked-project-navigation.test.js](tests/linked-project-navigation.test.js) | Checks linked project navigation — linked project navigation waits for review before opening the local editor / cancelled, locked or changed linked folders cannot bypass review and navigate | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [linked-review-gate.test.js](tests/linked-review-gate.test.js) | Checks linked review gate — cloud-linked opening without a local choice asks before offline fallback / cancelling cloud-linked offline fallback prevents the editor from loading | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [linked-review-model.test.js](tests/linked-review-model.test.js) | Checks linked review model — three-way review distinguishes local, cloud, deletions and conflicts / safe paragraph and object merges preserve independent changes; overlapping edits remain explicit | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [linked-review-verification.test.js](tests/linked-review-verification.test.js) | Checks linked review verification — recovery checks all files with bounded overlap and preserves a newly edited chapter / verification drains in-flight reads and makes no writes after a read error | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [local-account-selection.test.js](tests/local-account-selection.test.js) | Checks local account selection — explicit local route restores its own folder and account recent rather than the shared previous project / missing selected folder or login never falls back to another local project or guest account | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [local-file-opening.test.js](tests/local-file-opening.test.js) | Checks local file opening — local-file loading lasts through opening and cleans up on | Test purpose mapped. Assertions and runtime coverage vary. [08](docs/refinement/BATCH_08_REVIEW_HI.md) |
| [local-file-removal.test.js](tests/local-file-removal.test.js) | Checks local file removal — remove / the final file has no remove action and cannot be removed | Test purpose mapped. Assertions and runtime coverage vary.  |
| [local-file-word-count.test.js](tests/local-file-word-count.test.js) | Checks local file word count — word counts shimmer while loading and remain available after project reload | Test purpose mapped. Assertions and runtime coverage vary. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [local-files.test.js](tests/local-files.test.js) | Checks local files — Hindi text round trips without changing encoding, BOM or CRLF / external changes are never silently overwritten | Test purpose mapped. Assertions and runtime coverage vary.  |
| [local-folder-adapter.test.js](tests/local-folder-adapter.test.js) | Checks local folder adapter | Test purpose mapped. Assertions and runtime coverage vary. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [local-markdown.test.js](tests/local-markdown.test.js) | Checks local markdown — Markdown recognition does not change existing TXT or project formats / common Markdown formatting renders from source without modifying it | Test purpose mapped. Assertions and runtime coverage vary.  |
| [merge-snapshot-options.test.js](tests/merge-snapshot-options.test.js) | Checks merge snapshot options — draft save keeps verified metadata durable with snapshot deferral | Test purpose mapped. Assertions and runtime coverage vary. [06](docs/refinement/BATCH_06_REVIEW_HI.md) |
| [naming-category-normalization.test.js](tests/naming-category-normalization.test.js) | Checks naming category normalization — v2 removes repeated category IDs without changing names, sources or category order / same titles with different IDs remain distinct and repeated IDs retain extension fields | Test purpose mapped. Assertions and runtime coverage vary. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [naming-scan-execution.test.js](tests/naming-scan-execution.test.js) | Checks naming scan execution — orphan-only limited scan repairs only orphans and freezes candidate IDs for snapshot matching / limited all-name scan preserves global sources and unreadable orphan scan cannot attach a source | Test purpose mapped. Assertions and runtime coverage vary. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [naming-scoped-scan.test.js](tests/naming-scoped-scan.test.js) | Checks naming scoped scan — scoped naming plans preserve default scope and select chapter indices without path changes / shared Unicode matcher counts aliases without overlap | Test purpose mapped. Assertions and runtime coverage vary. [05](docs/refinement/BATCH_05_REVIEW_HI.md) |
| [paragraph-model.test.js](tests/paragraph-model.test.js) | Checks paragraph model | Test purpose mapped. Assertions and runtime coverage vary. [04](docs/refinement/BATCH_04_REVIEW_HI.md) |
| [part-details-action-height.test.js](tests/part-details-action-height.test.js) | Checks part details action height — empty synopsis retains its automatic compact height when actions hide | Test purpose mapped. Assertions and runtime coverage vary. [05](docs/refinement/BATCH_05_REVIEW_HI.md) [08](docs/refinement/BATCH_08_REVIEW_HI.md) |
| [profile-workspace-unlink.test.js](tests/profile-workspace-unlink.test.js) | Checks profile workspace unlink — profile workspace removal clears the association while preserving cloud login and project links / a failed cloud unlink leaves the current workspace association intact | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [project-data.test.js](tests/project-data.test.js) | Checks project data — portable preferences include editor settings and clipboard values, excluding credentials / folder settings survive reopening, including project-level templates | Test purpose mapped. Assertions and runtime coverage vary.  |
| [project-handle-storage.test.js](tests/project-handle-storage.test.js) | Checks project handle storage — blocked handle database rejects instead of waiting forever and closes a late connection / unresponsive database open reports a timeout | Test purpose mapped. Assertions and runtime coverage vary. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [project-library-actions.test.js](tests/project-library-actions.test.js) | Checks project library actions — removing a recent entry only changes history and persists the remaining entries / move copy verifies destination bytes and checks the source again | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) [10](docs/refinement/BATCH_10_REVIEW_HI.md) |
| [project-library-groups.test.js](tests/project-library-groups.test.js) | Checks project library groups — sync identity is verified against the same account and available cloud data / groups keep cloud/synced first and only insert separators between nonempty groups | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [project-library.test.js](tests/project-library.test.js) | Checks project library — local workspace choice persists and never resumes saved cloud accounts / external snapshot scans once per workspace, then a deleted folder is detected on click | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [project-repository.test.js](tests/project-repository.test.js) | Checks project repository | Test purpose mapped. Assertions and runtime coverage vary.  |
| [project-session.test.js](tests/project-session.test.js) | Checks project session — concurrent opens share a lease and only the last release closes it / cancelling an occupied project never takes it over; explicit choice can take over | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) |
| [project-startup-restore.test.js](tests/project-startup-restore.test.js) | Checks project startup restore — an unresponsive workspace cannot delay restoration of the saved active project / unavailable active-folder permission falls back to an available workspace without deleting the saved handle | Test purpose mapped. Assertions and runtime coverage vary. [01](docs/refinement/BATCH_01_REVIEW_HI.md) [02](docs/refinement/BATCH_02_REVIEW_HI.md) [10](docs/refinement/BATCH_10_REVIEW_HI.md) |
| [project-tabs.test.js](tests/project-tabs.test.js) | Checks project tabs — guest opening ignores cloud identity and passes an explicit offline choice / Home retains project editors and reopening a folder reuses its tab | Test purpose mapped. Assertions and runtime coverage vary. [03](docs/refinement/BATCH_03_REVIEW_HI.md) [08](docs/refinement/BATCH_08_REVIEW_HI.md) [10](docs/refinement/BATCH_10_REVIEW_HI.md) |
| [remote-adapter.test.js](tests/remote-adapter.test.js) | Checks remote adapter | Test purpose mapped. Assertions and runtime coverage vary. [07](docs/refinement/BATCH_07_REVIEW_HI.md) |
| [remote-ordering.test.js](tests/remote-ordering.test.js) | Checks remote ordering | Test purpose mapped. Assertions and runtime coverage vary.  |
| [run-storage-browser-test.cjs](tests/run-storage-browser-test.cjs) | Module/config run storage browser test — serveFixture | Catalogued. Semantic review open.  |
| [storage-contracts.test.js](tests/storage-contracts.test.js) | Checks storage contracts | Test purpose mapped. Assertions and runtime coverage vary. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [storage-integration.test.js](tests/storage-integration.test.js) | Checks storage integration | Test purpose mapped. Assertions and runtime coverage vary. [02](docs/refinement/BATCH_02_REVIEW_HI.md) |
| [workspace-folder-selection.test.js](tests/workspace-folder-selection.test.js) | Checks workspace folder selection — picker requests editing access and offers an explicit permission retry when needed / denied editing permission does not load or replace the existing workspace | Test purpose mapped. Assertions and runtime coverage vary.  |
