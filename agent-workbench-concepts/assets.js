const assetCategories = ['Social posts', 'Website', 'Video', 'Voice & audio', 'Concepts & mood boards', 'Other'];
const mediaUrls = new Map();
let mediaDatabase;
let archiveVisible = false;

function openMediaDatabase() {
  if (!mediaDatabase) mediaDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open('kommo-media-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return mediaDatabase;
}

async function storeMedia(id, file) {
  const db = await openMediaDatabase();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction('files', 'readwrite');
    transaction.objectStore('files').put(file, id);
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
  mediaUrls.set(id, Promise.resolve(URL.createObjectURL(file)));
}

function mediaUrl(id) {
  if (!mediaUrls.has(id)) mediaUrls.set(id, openMediaDatabase().then(db => new Promise((resolve, reject) => {
    const request = db.transaction('files').objectStore('files').get(id);
    request.onsuccess = () => resolve(request.result ? URL.createObjectURL(request.result) : '');
    request.onerror = () => reject(request.error);
  })));
  return mediaUrls.get(id);
}

function allAssets() {
  if (!state.mediaAssets) {
    state.mediaAssets = usesSamples() ? outputExamples().map((item, index) => ({
      ...item, id: 'sample-' + index, kind: index === 3 ? 'palette' : 'text',
      uses: ['Campaign caption', 'Landing page hero', 'Short-form video', 'Creative brief'][index],
      category: item.category,
      colors: ['#35483b', '#b8c69c', '#e5cfb1', '#f2eee3'],
    })) : [];
  }
  return state.mediaAssets;
}

function mediaCard(asset, inCanvas = false) {
  const index = allAssets().indexOf(asset);
  const preview = {
    text: `<div class="media-copy"><span class="label">${escapeHTML(asset.category)}</span><p>${escapeHTML(asset.body || '')}</p></div>`,
    palette: `<div class="media-palette"><div class="swatches">${asset.colors.map(color => `<i style="background:${color}" title="${color}"></i>`).join('')}</div><p>${escapeHTML(asset.body || '')}</p></div>`,
    image: `<img class="media-preview" data-media="${asset.id}" alt="${escapeHTML(asset.title)}">`,
    video: `<video class="media-preview" data-media="${asset.id}" aria-label="${escapeHTML(asset.title)}" controls preload="metadata" playsinline></video>`,
    audio: `<audio class="media-preview" data-media="${asset.id}" aria-label="${escapeHTML(asset.title)}" controls preload="metadata"></audio>`,
    file: `<div class="media-copy"><p>${escapeHTML(asset.file || 'File attachment')}</p></div>`,
  };
  return `<article class="card media-card">
    ${preview[asset.kind] || preview.file}
    <p class="media-missing hidden">Preview unavailable for this file.</p>
    <div class="media-info"><span class="label">${escapeHTML(asset.category)}${asset.archived ? ' · Archived' : ''}</span><h3>${escapeHTML(asset.title)}</h3>
    <p>${asset.uses ? 'Use for ' + escapeHTML(asset.uses) : 'No intended use added yet.'}</p>
    <div class="actions"><button class="text-btn" onclick="openPanel('asset-detail:${index}')">Details</button>
    ${inCanvas ? '' : `<button class="text-btn" onclick="archiveMedia(${index})">${asset.archived ? 'Restore' : 'Archive'}</button>`}</div></div></article>`;
}

function hydrateMedia() {
  for (const element of document.querySelectorAll('[data-media]')) {
    const showUnavailable = () => element.closest('.media-card, .freeform-node')?.querySelector('.media-missing')?.classList.remove('hidden');
    element.addEventListener('error', showUnavailable, { once: true });
    mediaUrl(element.dataset.media).then(url => {
      if (!element.isConnected) return;
      if (url) element.src = url;
      else showUnavailable();
    }).catch(showUnavailable);
  }
}

function outputCards() {
  const available = allAssets().filter(asset => !asset.archived);
  return available.length ? available.map(asset => mediaCard(asset)).join('') : '<p>No active assets yet.</p>';
}

function libraryView() {
  const items = allAssets().filter(asset => Boolean(asset.archived) === archiveVisible);
  const categories = [...new Set(items.map(asset => asset.category))];
  return bar() + `<div class="content operator">
    <div class="heading"><div><span class="label">Workspace media</span><h1>Asset library</h1></div>
      <button class="btn primary" onclick="openPanel('asset-import')">＋ Import asset</button></div>
    <div class="actions"><button class="btn ${archiveVisible ? '' : 'primary'}" onclick="showAssetLibrary(false)">Active assets</button>
      <button class="btn ${archiveVisible ? 'primary' : ''}" onclick="showAssetLibrary(true)">Archive</button></div>
    ${categories.map(category => `<section><div class="section-title"><h2>${escapeHTML(category)}</h2></div><div class="output-grid">${items.filter(asset => asset.category === category).map(asset => mediaCard(asset)).join('')}</div></section>`).join('') || '<p class="asset-empty">No assets here yet.</p>'}
  </div>`;
}

function showAssetLibrary(archived = false) {
  archiveVisible = archived;
  switchSurface('assets');
}

function archiveMedia(index) {
  const asset = allAssets()[index];
  if (!asset) return;
  asset.archived = !asset.archived;
  persist();
  closePanel();
  render();
}

function assetPanel(type) {
  const categories = assetCategories.map(category => `<option>${category}</option>`).join('');
  const title = `<label for="media-title">Asset name</label><input id="media-title" name="title" required>`;
  const use = `<label for="media-use">What could it be used for?</label><input id="media-use" name="uses" placeholder="For example, a video intro or a launch post">`;
  const category = `<label for="media-category">Category</label><select id="media-category" name="category">${categories}</select>`;
  if (type.startsWith('asset-detail:')) {
    const index = Number(type.split(':')[1]);
    const asset = allAssets()[index];
    if (!asset) return '';
    return `<h2>${escapeHTML(asset.title)}</h2>${mediaCard(asset, true)}<form onsubmit="saveAssetDetails(event,${index})">
      <label for="edit-media-category">Category</label><select id="edit-media-category" name="category">${assetCategories.map(item => `<option ${item === asset.category ? 'selected' : ''}>${item}</option>`).join('')}</select>
      <label for="edit-media-use">Intended use</label><input id="edit-media-use" name="uses" value="${escapeHTML(asset.uses || '')}"><button class="btn primary campaign-save">Save details</button>
      <button type="button" class="btn campaign-save" onclick="archiveMedia(${index})">${asset.archived ? 'Restore' : 'Archive'}</button></form>`;
  }
  if (type === 'asset-attach') {
    const board = boardList()[state.activeBoard];
    const choices = allAssets().filter(asset => !asset.archived && !board.assetIds?.includes(asset.id));
    return `<h2>Add from the library</h2>${choices.length ? `<form onsubmit="attachMedia(event)"><label for="media-existing">Asset</label><select id="media-existing" name="id">${choices.map(asset => `<option value="${asset.id}">${escapeHTML(asset.title)}</option>`).join('')}</select><button class="btn primary campaign-save">Add to canvas</button></form>` : '<p>All available assets are already on this canvas. Import a file or create an asset to add more.</p>'}`;
  }
  if (type === 'asset-generate') {
    const profiles = (state.models || []).map(model => `<option data-capabilities="${escapeHTML(model.capabilities.join('|'))}">${escapeHTML(model.provider + ' / ' + model.name)}</option>`).join('');
    return `<h2>Generate an asset</h2><form onsubmit="generateCanvasMedia(event)">${title}${use}
      <label for="media-kind">Output</label><select id="media-kind" name="kind" onchange="toggleGenerationInputs(this.value)"><option value="palette">Mood board palette · Local</option><option value="Image">Image · AI request</option><option value="Voice">Voice · AI request</option><option value="Video">Video · AI request</option></select>
      <div id="media-colors"><label>Palette colors</label><div class="actions">${['#35483b','#b8c69c','#e5cfb1','#f2eee3'].map((color,index) => `<input type="color" name="colors" aria-label="Color ${index+1}" value="${color}">`).join('')}</div></div>
      <div id="media-model" hidden><label for="media-profile">Model profile</label><select id="media-profile" name="model"><option value="">Unassigned</option>${profiles}</select><p>AI requests stay on the canvas until a model is connected.</p></div>
      <label for="media-brief">Brief</label><textarea id="media-brief" name="brief" required></textarea><button class="btn primary campaign-save" id="media-generate-button">Create mood board</button>
    </form>`;
  }
  return `<h2>Import an asset</h2><form onsubmit="importMedia(event)"><label for="media-file">Media file</label><input id="media-file" name="file" type="file" required>${category}${use}<button class="btn primary campaign-save">Import file</button></form>`;
}

function toggleGenerationInputs(kind) {
  const local = kind === 'palette';
  document.getElementById('media-colors').hidden = !local;
  document.getElementById('media-model').hidden = local;
  const required = { Image: 'Image generation', Voice: 'Voice output', Video: 'Video generation' }[kind];
  const select = document.getElementById('media-profile');
  for (const option of select.options) {
    if (!option.value) continue;
    option.hidden = option.disabled = !option.dataset.capabilities.split('|').includes(required);
  }
  if (select.selectedOptions[0]?.disabled) select.value = '';
  document.getElementById('media-generate-button').textContent = local ? 'Create mood board' : 'Save AI request';
}

function saveAssetDetails(event, index) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const asset = allAssets()[index];
  if (!asset) return;
  asset.category = field(form, 'category');
  asset.uses = field(form, 'uses');
  persist();
  closePanel();
  render();
}

function addCanvasAsset(board, id) {
  if (board) board.assetIds = [...new Set([...(board.assetIds || []), id])];
}

function attachMedia(event) {
  event.preventDefault();
  const id = field(new FormData(event.currentTarget), 'id');
  if (!allAssets().some(asset => asset.id === id && !asset.archived)) return;
  addCanvasAsset(boardList()[state.activeBoard], id);
  persist();
  closePanel();
  render();
}

function newAssetId() {
  return 'asset-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

async function importMedia(event, fileOverride, useOverride) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const file = fileOverride ?? form.get('file');
  if (!file?.name) return notify('Choose a file.');
  const destination = state;
  const destinationId = workspace;
  const board = surface === 'boards' ? boardList()[state.activeBoard] : null;
  const id = newAssetId();
  const majorType = file.type.split('/')[0];
  const kind = ['image', 'video', 'audio'].includes(majorType) ? majorType : 'file';
  const category = fileOverride ? ({ image: 'Concepts & mood boards', video: 'Video', audio: 'Voice & audio' }[kind] || 'Other') : field(form, 'category');
  const assets = allAssets();
  const submit = event.currentTarget.querySelector('button[type="submit"],button:not([type])');
  if (submit) submit.disabled = true;
  try { await storeMedia(id, file); }
  catch {
    if (submit) submit.disabled = false;
    return notify('This browser could not save the file. Try serving the app locally or choose a smaller file.');
  }
  if (workspaceStates[destinationId] !== destination || destination.mediaAssets !== assets) return;
  assets.push({ id, title: file.name, file: file.name, kind, category, uses: useOverride ?? field(form, 'uses') });
  addCanvasAsset(board, id);
  writeStorage('workbench-v1-' + destinationId, destination);
  if (destination === state) {
    closePanel();
    render();
  }
}

function generateCanvasMedia(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const board = boardList()[state.activeBoard];
  const title = field(form, 'title');
  const brief = field(form, 'brief');
  if (!board || !title || !brief) return notify('Enter an asset name and a brief.');
  const kind = field(form, 'kind');
  const uses = field(form, 'uses');
  if (kind === 'palette') {
    const id = newAssetId();
    const colors = form.getAll('colors').filter(color => /^#[a-f0-9]{6}$/i.test(color));
    allAssets().push({ id, title, kind, category: 'Concepts & mood boards', body: brief, uses, colors });
    addCanvasAsset(board, id);
  } else {
    board.requests ||= [];
    board.requests.push({ title, brief, kind, uses, model: field(form, 'model') });
  }
  persist();
  closePanel();
  render();
}
