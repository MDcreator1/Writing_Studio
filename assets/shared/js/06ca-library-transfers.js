'use strict';

(function initializeLibraryTransfers(root) {
  let opened = false;
  function stylePanelClose(button) {
    button.className = 'library-transfer-close'; button.textContent = '×';
    button.setAttribute('aria-label', 'Close panel'); button.title = 'Close';
  }
  function offerCloseEditor(container, message, prepare) {
    container.querySelector('[data-close-local-editor]')?.remove();
    if (!/local editor बंद करें|Close this project in the editor before uploading/i.test(message || '')) return;
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = 'Close Editor'; button.dataset.closeLocalEditor = '';
    button.onclick = async () => {
      button.disabled = true;
      try {
        if (typeof root.flushEditorHTMLMemoryCommit === 'function') await root.flushEditorHTMLMemoryCommit();
        if (typeof root.saveCurrentProject === 'function') await root.saveCurrentProject();
        if (prepare) await prepare();
        root.location.href = 'home.html';
      } catch (error) {
        button.disabled = false;
        const status = container.closest('dialog, .lm-app-panel')?.querySelector('[role="status"]');
        if (status) status.textContent = 'Unable to close the editor: ' + error.message;
      }
    };
    container.append(button);
  }
  function account(connection) { return JSON.stringify([connection?.profile?.instanceId, connection?.profile?.userId, connection?.profile?.id]); }
  async function assertConnection(connection) {
    if (!connection || account(connection) !== account(await projectLibraryConnection())) throw new Error('The cloud account changed. Reopen the library and try again.');
  }
  async function canUpload(handle, connection) {
    if (!connection || !handle) return false;
    try {
      const directory = await handle.getDirectoryHandle('.lekhak-sync');
      const link = JSON.parse(await (await directory.getFileHandle('folder-link.json')).getFile().then(file => file.text()));
      // Existing links use the information panel, including stale links.
      return false;
    } catch (error) { return error.name === 'NotFoundError'; }
  }
  async function assertInactive(handle) {
    if (projectDirectoryHandle && await handle.isSameEntry(projectDirectoryHandle)) throw new Error('Close this project in the editor before uploading it.');
  }
  async function cloudInfo(handle, connection, state = {}) {
    if (!handle) return 'Local folder access is unavailable. Open this project once to grant access and inspect its cloud link.';
    let link;
    try {
      const directory = await handle.getDirectoryHandle('.lekhak-sync');
      state.original = await (await directory.getFileHandle('folder-link.json')).getFile().then(file => file.text());
      link = JSON.parse(state.original);
      state.hasSavedLink = true;
    } catch (error) {
      if (error.name === 'NotFoundError') return 'Cloud link: Not linked.\nSign in to a cloud account to upload this project.';
      return 'Cloud link: Unable to read link information.\n' + error.message;
    }
    const lines = [
      'Server ID: ' + (link.account?.[0] || 'Not recorded'),
      'Account ID: ' + (link.account?.[1] || 'Not recorded'),
      'Cloud project ID: ' + (link.projectId || 'Not recorded'),
      'Linked on: ' + (link.linkedAt || 'Not recorded in this older link'),
      'Link setup: ' + (link.initializing ? 'Incomplete' : 'Completed')
    ];
    if (!connection || JSON.stringify(link.account) !== JSON.stringify([connection.profile.instanceId, connection.profile.userId])) {
      state.unverifiedAccount = true;
      lines.push('Saved link: Unverified metadata only; this does not prove the project exists in the cloud.');
      lines.push('Cloud status: Not verified. Sign in to the original account on its server to check availability.');
    } else {
      lines.push('Connected account: ' + (connection.profile.name || connection.profile.userId));
      try {
        await verifyLibraryCloudProject(connection, link.projectId);
        lines.push('Cloud status: Project and document data are available.');
        lines.push('Sync status: Availability verified; latest local/cloud content equality has not been checked.');
      } catch (error) {
        state.confirmedMissing = Boolean(error.libraryProjectMissing);
        lines.push(state.confirmedMissing ? 'Cloud status: Project was deleted or is unavailable on the server.' : 'Cloud status: Could not verify project data. ' + error.message);
      }
    }
    return lines.join('\n');
  }
  async function removeMissingCloudLink(handle, connection, expected) {
    await assertConnection(connection);
    const directory = await handle.getDirectoryHandle('.lekhak-sync');
    const original = await (await directory.getFileHandle('folder-link.json')).getFile().then(file => file.text());
    if (original !== expected) throw new Error('The link changed. Reopen its information panel.');
    const link = JSON.parse(original);
    if (JSON.stringify(link.account) !== JSON.stringify([connection.profile.instanceId, connection.profile.userId])) throw new Error('Sign in to the original account first.');
    const detach = async () => {
      await assertConnection(connection);
      try {
        await verifyLibraryCloudProject(connection, link.projectId);
        throw new Error('The cloud project is available. Its link has been kept.');
      } catch (error) { if (!error.libraryProjectMissing) throw error; }
      const latest = await (await directory.getFileHandle('folder-link.json')).getFile().then(file => file.text());
      if (latest !== original) throw new Error('The link changed during verification.');
      await directory.removeEntry('folder-link.json');
    };
    if (!root.LmDatabasePanel?.withFolderSyncPaused) throw new Error('Sync cannot be paused safely. Try again from Home.');
    await root.LmDatabasePanel.withFolderSyncPaused(link.projectId, detach);
  }
  function showCloudInfo(handle, connection, title) {
    if (opened) return;
    opened = true;
    const panel = document.createElement('dialog');
    panel.className = 'library-transfer-panel library-cloud-info-panel'; panel.setAttribute('aria-label', 'Cloud link information');
    const heading = document.createElement('h2'); heading.textContent = 'Cloud link information';
    const name = document.createElement('p'); name.textContent = title;
    const details = document.createElement('p'); details.className = 'library-cloud-info'; details.textContent = 'Checking link information…';
    details.setAttribute('role', 'status');
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close';
    stylePanelClose(close);
    const state = {};
    const unlink = document.createElement('button'); unlink.type = 'button'; unlink.textContent = 'Disconnect Saved Link'; unlink.hidden = true;
    const actions = document.createElement('div'); actions.className = 'library-transfer-actions library-cloud-info-actions';
    unlink.className = 'library-cloud-disconnect';
    actions.append(unlink);
    const progress = document.createElement('progress'); progress.hidden = true; progress.setAttribute('aria-label', 'Disconnecting saved link');
    let removing = false;
    let confirming = false;
    let information = '';
    const cancelConfirmation = () => {
      confirming = false;
      heading.textContent = 'Cloud link information';
      details.textContent = information;
      unlink.textContent = 'Disconnect Saved Link';
      close.focus();
    };
    unlink.onclick = async () => {
      if (removing) return;
      if (!confirming) {
        information = details.textContent;
        confirming = true;
        heading.textContent = 'Disconnect saved cloud link?';
        details.textContent = 'Do you want to disconnect this saved cloud link from the local folder? Local story files and any cloud project will be kept. Uploading again will create a new link.';
        unlink.textContent = 'Confirm Disconnect';
        close.focus();
        return;
      }
      removing = true; unlink.disabled = true; close.disabled = true; progress.hidden = false;
      try {
        details.textContent = 'Removing the obsolete cloud link…';
        if (!root.LmDatabasePanel?.disconnectLibraryLink) throw new Error('Link management is unavailable. Reload the page.');
        await root.LmDatabasePanel.disconnectLibraryLink(handle, state.original);
        details.textContent = 'Cloud link removed. Local project files are unchanged.';
        unlink.hidden = true;
        await refresh();
        // Refresh reopens the library in the dialog top layer. Keep this result above it.
        if (panel.open) { panel.close(); panel.showModal(); }
      } catch (error) { details.textContent = 'Cloud link was not removed. ' + error.message; }
      finally {
        removing = false; confirming = false; progress.hidden = true;
        close.disabled = false; unlink.disabled = false;
        heading.textContent = 'Cloud link information'; unlink.textContent = 'Disconnect Saved Link'; close.focus();
      }
    };
    const previous = document.activeElement;
    const dismiss = () => { if (removing) return; panel.close(); panel.remove(); opened = false; if (previous?.isConnected) previous.focus(); };
    close.onclick = () => { if (removing) return; if (confirming) cancelConfirmation(); else dismiss(); };
    panel.addEventListener('cancel', event => { event.preventDefault(); if (removing) return; if (confirming) cancelConfirmation(); else dismiss(); });
    panel.addEventListener('keydown', event => event.stopPropagation());
    panel.append(heading, name, details, progress, actions, close); document.body.append(panel); panel.showModal(); close.focus();
    void cloudInfo(handle, connection, state).then(message => { if (panel.open) { details.textContent = message; unlink.hidden = !state.hasSavedLink; } }).catch(error => { if (panel.open) details.textContent = 'Unable to check cloud information. ' + error.message; });
  }
  async function addCloudAction(row, handle, connection, title, verified = false) {
    if(!connection)return;
    if (verified) return addLinkedDelete(row, handle, connection, title);
    if (!verified && await canUpload(handle, connection)) return addUpload(row, handle, connection, title);
    const actions = row.querySelector('.story-library-row-actions');
    if (!actions) return;
    const info = transferButton('upload', () => showCloudInfo(handle, connection, title));
    info.dataset.libraryTransfer = 'cloud-info'; info.classList.add('is-unavailable-upload');
    info.title = 'View cloud link information'; info.setAttribute('aria-label', info.title);
    actions.insertBefore(info, actions.querySelector('[data-library-action="delete"]'));
  }
  function addLinkedDelete(row, handle, connection, title) {
    const actions = row.querySelector('.story-library-row-actions');
    if (!actions) return;
    let remove = actions.querySelector('[data-library-action="delete"]');
    if (!remove) { remove = transferButton('delete', () => {}); actions.append(remove); }
    remove.onclick = event => {
      event.preventDefault(); event.stopPropagation();
      if (opened) return;
      opened = true;
      const panel = document.createElement('dialog'); panel.className = 'library-transfer-panel';
      const heading = document.createElement('h2'); heading.textContent = 'Delete linked project?';
      const status = document.createElement('p'); status.setAttribute('role', 'status'); status.textContent = `Choose where to delete “${title}”. Deleted files cannot be restored here.`;
      const controls = document.createElement('div'); controls.className = 'library-transfer-actions'; controls.style.flexWrap = 'wrap';
      const dismissButton = document.createElement('button'); dismissButton.type = 'button'; stylePanelClose(dismissButton);
      let busy = false;
      const close = () => { if (busy) return; panel.close(); panel.remove(); opened = false; };
      dismissButton.onclick = close;
      panel.addEventListener('cancel', event => { event.preventDefault(); close(); });
      for (const [choice, label] of [['cloud','Cloud only'],['local','Local only'],['both','Both']]) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
        button.onclick = async () => {
          if (choice === 'cancel') return close();
          // Ask for an external folder's parent from the user's click.
          const parentSelection = choice !== 'cloud' ? (async () => {
            const relative = await workspaceDirectoryHandle?.resolve(handle);
            if (relative?.length) {
              let parent = workspaceDirectoryHandle;
              for (const segment of relative.slice(0,-1)) parent = await parent.getDirectoryHandle(segment);
              return parent;
            }
            return root.showDirectoryPicker({id:'lekhak-delete-project-parent',mode:'readwrite'});
          })() : null;
          busy = true; dismissButton.disabled = true; for (const item of controls.children) item.disabled = true;
          try {
            const parent = parentSelection ? await parentSelection : null;
            await assertConnection(connection); await assertInactive(handle);
            if (parent && !await (await parent.getDirectoryHandle(handle.name)).isSameEntry(handle)) throw new Error('Choose the parent folder containing this project.');
            const directory = await handle.getDirectoryHandle('.lekhak-sync');
            const link = JSON.parse(await (await directory.getFileHandle('folder-link.json')).getFile().then(file=>file.text()));
            if (JSON.stringify(link.account)!==JSON.stringify([connection.profile.instanceId,connection.profile.userId])) throw new Error('The linked account changed.');
            status.textContent = 'Deleting project…';
            await root.LmDatabasePanel.withFolderSyncPaused(link.projectId, async () => {
              if (choice !== 'local') {
                const latest = await connection.adapter.manifest(link.projectId);
                await root.LmDatabasePanel.deleteHomeProject(latest.project, connection);
              }
              if (choice !== 'cloud') await parent.removeEntry(handle.name,{recursive:true});
              else await directory.removeEntry('folder-link.json');
            });
            await pruneMissingRecentProjects();
            await refresh(); busy = false; close();
          } catch (error) {
            status.textContent = error.name==='AbortError'?'Deletion cancelled.':error.message;
            busy = false;
            dismissButton.disabled = false;
            for (const item of controls.children) item.hidden=true;
          }
        };
        controls.append(button);
      }
      panel.append(heading,status,controls,dismissButton); document.body.append(panel); panel.showModal(); dismissButton.focus();
    };
  }
  function open({ title, question, confirmLabel, perform, prepareCloseEditor }) {
    if (opened) return;
    opened = true;
    const previous = document.activeElement;
    const panel = document.createElement('dialog');
    panel.className = 'library-transfer-panel';
    panel.setAttribute('aria-label', title);
    panel.innerHTML = '<h2></h2><p class="library-transfer-question"></p><p role="status" aria-live="polite"></p><progress aria-label="Transfer in progress" hidden></progress><div class="library-transfer-actions"><button type="button" data-confirm></button></div><button type="button" data-cancel></button>';
    panel.querySelector('h2').textContent = title;
    panel.querySelector('.library-transfer-question').textContent = question;
    const status = panel.querySelector('[role="status"]');
    const bar = panel.querySelector('progress');
    const yes = panel.querySelector('[data-confirm]');
    const no = panel.querySelector('[data-cancel]');
    stylePanelClose(no);
    yes.textContent = confirmLabel;
    let busy = false;
    const beforeUnload = event => { event.preventDefault(); event.returnValue = ''; };
    function close() {
      if (busy) return;
      panel.close(); panel.remove(); opened = false;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    }
    no.onclick = close;
    panel.addEventListener('cancel', event => { event.preventDefault(); close(); });
    panel.addEventListener('keydown', event => event.stopPropagation());
    yes.onclick = async () => {
      if (busy) return;
      busy = true; yes.disabled = true; no.disabled = true; bar.hidden = false;
      root.addEventListener('beforeunload', beforeUnload);
      const progress = message => { status.textContent = message; };
      try {
        // perform() starts its folder picker directly from this confirmed click.
        await perform(progress);
        progress('Transfer complete. Updating the library…');
        await refresh();
        busy = false; close();
      } catch (error) {
        status.textContent = error.name === 'AbortError' ? 'Folder selection cancelled. Nothing was transferred.' : error.message;
        // Retrying a partial upload/download can create duplicate projects.
        // Keep the error visible and require a fresh library/confirmation flow.
        no.disabled = false; yes.hidden = true;
        offerCloseEditor(panel.querySelector('.library-transfer-actions'), error.message, prepareCloseEditor);
      } finally {
        busy = false; bar.hidden = true; root.removeEventListener('beforeunload', beforeUnload);
      }
    };
    document.body.append(panel); panel.showModal(); yes.focus();
  }
  async function refresh() {
    const library = document.getElementById('myFolderLibrary');
    if (library?.open) { library.close(); await showMyFolderLibrary(); }
  }
  function transferButton(kind, click) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'story-library-row-action';
    button.dataset.libraryTransfer = kind;
    button.title = kind === 'upload' ? 'Upload project to cloud' : kind === 'delete' ? 'Delete cloud project' : 'Download project to local folder';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = lmIcon(kind === 'upload' ? 'cloud2' : kind === 'delete' ? 'delete' : 'projectFolderDefault');
    button.onclick = event => { event.preventDefault(); event.stopPropagation(); click(); };
    return button;
  }
  function addUpload(row, handle, connection, title) {
    const actions = row.querySelector('.story-library-row-actions');
    if (!actions) return;
    const upload = transferButton('upload', () => startUpload(handle, connection, title));
    actions.insertBefore(upload, actions.querySelector('[data-library-action="delete"]'));
  }
  function startUpload(handle, connection, title) {
    open({
      title: 'Upload project', question: `Do you want to upload “${title}” to this cloud account? Keep the project closed in other tabs until this finishes.`, confirmLabel: 'Upload Project',
      async prepareCloseEditor() {
        await saveStoredDirectoryHandle(handle, 'library-pending-upload');
        sessionStorage.setItem('library-pending-upload', JSON.stringify({ title, account: account(connection) }));
      },
      async perform(progress) {
        await assertConnection(connection);
        await assertInactive(handle);
        if (!await canUpload(handle, connection)) throw new Error('This folder is linked to a different account or its link cannot be verified.');
        progress('Reading project files and uploading to the cloud…');
        const result = await root.LmDatabasePanel.linkNewHomeProject(handle, connection, {
          onProgress: message => { const count = String(message).match(/\d+\/\d+/)?.[0]; progress('Uploading and synchronizing project data' + (count ? ' · ' + count : '…')); }
        });
        await assertConnection(connection);
        if (result.conflicts?.length) throw new Error('The transfer has conflicts. The local project is preserved; review sync before trying again.');
        progress('Verifying the saved cloud data…');
        await verifyLibraryCloudProject(connection, result.projectId);
      }
    });
  }
  async function resumeUpload() {
    const saved = sessionStorage.getItem('library-pending-upload');
    if (!saved) return;
    try {
      const pending = JSON.parse(saved);
      const connection = await projectLibraryConnection();
      if (!connection || account(connection) !== pending.account) throw new Error('Sign in to the original cloud account to continue uploading.');
      const handle = await readStoredDirectoryHandle('library-pending-upload');
      if (!handle) throw new Error('Open the project folder again to continue uploading.');
      startUpload(handle, connection, pending.title);
      sessionStorage.removeItem('library-pending-upload');
    } catch (error) { showMiniReminder(error.message); }
  }
  function addDownload(row, project, connection) {
    const actions = document.createElement('span'); actions.className = 'story-library-row-actions';
    const download = transferButton('download', () => open({
      title: 'Download project', question: `Do you want to download “${project.title}” to a local folder? A new project folder will be created inside the folder you choose.`, confirmLabel: 'Choose Folder & Download',
      async perform(progress) {
        const destination = await root.showDirectoryPicker({ id: 'lekhak-library-download', mode: 'readwrite' });
        await assertConnection(connection);
        progress('Verifying cloud project data…');
        await verifyLibraryCloudProject(connection, project.id);
        const name = String(project.title || 'Project').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/, '').slice(0, 100) + '-' + project.id;
        try { await destination.getDirectoryHandle(name); throw new Error('This project folder already exists. Choose a different destination.'); }
        catch (error) { if (error.name !== 'NotFoundError') throw error; }
        const child = await destination.getDirectoryHandle(name, { create: true });
        try {
          const engine = root.LmFolderSync.create(child, connection);
          await engine.restoreFromCloud(project.id, { onProgress: progress });
          await assertConnection(connection);
          progress('Verifying downloaded files…');
          await validateExternalProjectFiles(child);
          await engine.preview();
          await root.LmDatabasePanel.rememberLibraryFolder(child, project.id, connection);
          await rememberDownloadedLibraryProject(child, project, connection);
        } catch (error) {
          throw new Error(`Download did not finish. Partial files are kept in “${name}”; no existing project was overwritten. ${error.message}`);
        }
      }
    }));
    const remove = transferButton('delete', () => open({
      title: 'Delete cloud project', question: `Do you really want to delete “${project.title}” from the cloud?`, confirmLabel: 'Delete Project',
      async perform(progress) {
        await assertConnection(connection);
        progress('Checking the cloud project…');
        const latest = await connection.adapter.manifest(project.id);
        if (latest?.project?.id !== project.id) throw new Error('The cloud project could not be verified.');
        progress('Deleting the cloud project…');
        await root.LmDatabasePanel.deleteHomeProject(latest.project, connection);
      }
    }));
    actions.append(download, remove); row.append(actions);
  }
  root.LmLibraryTransfer = Object.freeze({ canUpload, addUpload, addDownload, addCloudAction, cloudInfo, removeMissingCloudLink, offerCloseEditor, resumeUpload });
})(window);
