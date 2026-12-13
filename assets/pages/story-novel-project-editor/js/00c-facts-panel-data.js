'use strict';

(function initializeFactsPanelDataModule() {
  const factsFile = 'Story_Facts.json';

  function normalizeFacts(facts) {
    return facts.flatMap((fact, index) => {
      const value = typeof fact === 'string' ? { keyword: 'Fact ' + (index + 1), description: fact } : fact;
      if (!value) return [];
      const [normalized] = normalizeStoryFacts([{ ...value, id: value.id || `fact-${Date.now()}-${index}` }]);
      return normalized ? [{ ...value, ...normalized }] : [];
    });
  }

  async function readDedicatedFacts() {
    try {
      const handle = await getProjectFileHandle(factsFile);
      const payload = JSON.parse(await readFileText(handle));
      const facts = Array.isArray(payload) ? payload : payload?.facts;
      if (!Array.isArray(facts) || facts.some(fact => typeof fact !== 'string' &&
          (!fact || typeof fact !== 'object' || Array.isArray(fact)))) {
        throw new Error('Invalid facts file format.');
      }
      return { found: true, facts };
    } catch (error) {
      if (error?.name === 'NotFoundError') return { found: false, facts: [] };
      throw new Error('Story_Facts.json could not be read. The original file was kept.', { cause: error });
    }
  }

  async function readLegacyManifestFacts() {
    try {
      const handle = await getProjectFileHandle(PROJECT_MANIFEST_FILE);
      const payload = JSON.parse(await readFileText(handle));
      return normalizeStoryFacts(payload?.facts || payload?.storyFacts);
    } catch (error) {
      if (error?.name !== 'NotFoundError') console.warn('Legacy facts recovery failed:', error);
      return [];
    }
  }

  async function writeProjectData(facts = storyFacts) {
    if (window.LmDatabaseEditor?.active()) return window.LmDatabaseEditor.persistFacts(facts);
    // Keep document attachment fields that are specific to Project Details.
    const nextFacts = normalizeFacts(facts);
    const project = projectDirectoryHandle;
    if (project) {
      await readDedicatedFacts();
      if (project !== projectDirectoryHandle) throw new Error('Project changed during facts save.');
      const handle = await getProjectFileHandle(factsFile, { create: true });
      const payload = JSON.stringify({ facts: nextFacts }, null, 2);
      await writeFileText(handle, payload);
      if (await readFileText(handle) !== payload) throw new Error('Facts file verification failed.');
    }
    if (project !== projectDirectoryHandle) return;
    storyFacts = nextFacts;
    localStorage.setItem(FACTS_STORAGE_KEY, JSON.stringify(storyFacts));
  }

  async function ensureLegacyMigration(knownLegacyFacts = null) {
    if (!projectDirectoryHandle) return [];
    let dedicated;
    try {
      dedicated = await readDedicatedFacts();
    } catch (error) {
      console.warn(error.message, error.cause);
      window.showMiniReminder?.(error.message);
      storyFacts = [];
      return storyFacts;
    }
    if (dedicated.found) {
      storyFacts = normalizeFacts(dedicated.facts);
    } else {
      const supplied = knownLegacyFacts === null ? [] : normalizeStoryFacts(knownLegacyFacts);
      storyFacts = supplied.length ? supplied : await readLegacyManifestFacts();
      if (storyFacts.length) await writeProjectData(storyFacts);
    }
    localStorage.setItem(FACTS_STORAGE_KEY, JSON.stringify(storyFacts));
    return storyFacts;
  }

  async function loadProjectData() {
    if (!projectDirectoryHandle) return;
    await ensureLegacyMigration(projectManifest?.facts || null);
  }

  window.LmFactsPanelData = Object.freeze({ loadProjectData, writeProjectData, ensureLegacyMigration });
})();
