(() => {
  const keys=['lm_editor_advanced_settings_v1','lm_editor_quick_settings_pins_v1','lm_editor_advanced_explanation_language_v1',
    'lm_advanced_import_promote_settings_v1','lm_rendering_snapshot_scope_v1','lm_autosave_enabled','lm_editor_find_mode','lm_editor_replace_scope',
    'lm_editor_statuses_visible','lm_tool_dock_position','lm_floating_panel_positions','lm_focus_editor_width_percent'];
  function safeKey(key){return keys.includes(key)||/^lm_editor_auto_scroll_/.test(key);}
  function preferences(){
    const values={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(safeKey(key))values[key]=localStorage.getItem(key);}
    const clipboard={enabled:isCopySettingsEnabled,mode:copyParaMode,gaps:copyParagraphGaps,pasteEnabled:isPasteSettingsEnabled,
      lineSpacing:smartPasteLineSpacing,paragraphGap:smartPasteParagraphGap,fontSize:smartPasteFontSize,autoApply:smartPasteAutoApply};
    return {version:1,values,clipboard,workflow:window.LmAdvancedImportPromoteSettings?.exportPortable?.()};
  }
  function restorePreferences(snapshot){
    if(!snapshot)return;
    for(const [key,value] of Object.entries(snapshot.values||{}))if(safeKey(key)&&typeof value==='string')localStorage.setItem(key,value);
    const values=snapshot.values||{};
    if(typeof isAutoSaveEnabled!=='undefined'&&values.lm_autosave_enabled!==undefined)isAutoSaveEnabled=values.lm_autosave_enabled!=='false';
    if(typeof editorFindMode!=='undefined'&&values.lm_editor_find_mode!==undefined)editorFindMode=normalizeEditorFindMode(values.lm_editor_find_mode);
    if(typeof editorReplaceScope!=='undefined'&&values.lm_editor_replace_scope!==undefined)editorReplaceScope=normalizeEditorReplaceScope(values.lm_editor_replace_scope);
    if(typeof visibleEditorStatuses!=='undefined'&&values.lm_editor_statuses_visible!==undefined)visibleEditorStatuses=normalizeStatusVisibility(values.lm_editor_statuses_visible);
    if(typeof lmEditorAdvancedNumber==='function')document.documentElement.style.setProperty('--editor-padding-bottom',lmEditorAdvancedNumber('editorBottomPadding',20)+'%');
    window.LmAdvancedImportPromoteSettings?.restorePortable?.(snapshot.workflow);
    const c=snapshot.clipboard||{};
    if(typeof c.enabled==='boolean')isCopySettingsEnabled=c.enabled;
    if(['gap','single'].includes(c.mode))copyParaMode=c.mode;
    if(Number.isFinite(c.gaps))copyParagraphGaps=Math.max(0,Math.min(4,Math.round(c.gaps)));
    if(typeof c.pasteEnabled==='boolean')isPasteSettingsEnabled=c.pasteEnabled;
    if(Number.isFinite(c.lineSpacing))smartPasteLineSpacing=c.lineSpacing;
    if(Number.isFinite(c.paragraphGap))smartPasteParagraphGap=c.paragraphGap;
    if(Number.isFinite(c.fontSize))smartPasteFontSize=c.fontSize;
    if(typeof c.autoApply==='boolean')smartPasteAutoApply=c.autoApply;
    if(typeof getStoryStorageKey==='function'&&typeof COPY_SETTINGS_ENABLED_KEY!=='undefined'){
      for(const [key,value] of [[COPY_SETTINGS_ENABLED_KEY,isCopySettingsEnabled],[COPY_PARA_MODE_KEY,copyParaMode],
        [COPY_PARAGRAPH_GAPS_KEY,copyParagraphGaps],[SMART_PASTE_AUTO_APPLY_KEY,smartPasteAutoApply]])localStorage.setItem(getStoryStorageKey(key),String(value));
    }
  }
  function documentSettings(item){return {
    formatting:Object.fromEntries(['fontSize','fontFamily','alignment','lineHeight','paragraphGap','paragraphMargin'].map(key=>[key,item[key]??null])),
    editorSettings:item.editorSettings||{},notes:item.notes||[]
  };}
  async function writeFolder(){
    if(typeof projectDirectoryHandle==='undefined'||!projectDirectoryHandle)return;
    const payload={globalTextFormatting:projectManifest.globalTextFormatting||{},autoScroll:projectManifest.autoScroll||{},smartPaste:projectManifest.smartPaste||{},preferences:preferences()};
    if(window.LmLocalFolderAdapter)await window.LmLocalFolderAdapter.create(projectDirectoryHandle).writeJson('Project_Editor_Settings.json',payload);
    else await writeFileText(await projectDirectoryHandle.getFileHandle('Project_Editor_Settings.json',{create:true}),JSON.stringify(payload));
  }
  async function loadFolder(handle){
    try{
      const snapshot=window.LmLocalFolderAdapter?await window.LmLocalFolderAdapter.create(handle).readJson('Project_Editor_Settings.json'):
        JSON.parse(await readFileText(await handle.getFileHandle('Project_Editor_Settings.json')));
      for(const key of ['globalTextFormatting','autoScroll','smartPaste'])if(snapshot[key])projectManifest[key]=snapshot[key];
      if(typeof loadPasteCopySettings==='function')loadPasteCopySettings();
      restorePreferences(snapshot.preferences);
    }
    catch(error){if(error.name!=='NotFoundError')throw error;await writeFolder();}
  }
  let timer;
  function scheduleSave(){
    clearTimeout(timer);timer=setTimeout(()=>{
      const action=window.LmDatabaseEditor?.active()?window.LmDatabaseEditor.persistAdvancedSettings():writeFolder();
      Promise.resolve(action).catch(error=>{console.error('Project preferences save failed',error);window.showMiniReminder?.('Settings save नहीं हुईं: '+error.message);});
    },250);
  }
  window.LmProjectData=Object.freeze({preferences,restorePreferences,documentSettings,writeFolder,loadFolder,scheduleSave});
})();
