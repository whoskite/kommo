const runningImageBatches = new Set();

function generationReferences(board, item) {
  const context = upstreamElements(board, item.key);
  const linkedKeys = new Set((board.links || [])
    .filter(link => link.from === item.key && link.kind !== 'generated')
    .map(link => link.to));
  const downstream = item.kind === 'Stage' ? boardElements(board).filter(reference =>
    reference.kind === 'image' && linkedKeys.has(reference.key) &&
    (!reference.asset.model || (board.links || []).some(link =>
      link.from === item.key && link.to === reference.key && link.kind === 'reference'))) : [];
  const sources = new Map();
  if (item.kind === 'image') sources.set(item.asset.id, item);
  for (const reference of [...context, ...downstream]) {
    if (reference.kind === 'image') sources.set(reference.asset.id, reference);
  }
  return { context, sources: [...sources.values()].slice(0, 4) };
}

async function imageModels() {
  try {
    const response = await fetch('/api/image-models', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    return await response.json();
  } catch {
    return { configured: false, models: {} };
  }
}

function renderGenerationForm(editor, board, item) {
  const isImage = item.kind === 'image';
  const previous = board.imageSettings?.[item.key];
  const { context, sources } = generationReferences(board, item);
  const linkedStage = context.find(reference => reference.kind === 'Stage');
  const suggested = item.node?.imagePrompt || linkedStage?.node?.imagePrompt || '';
  const references = [...new Set([...sources.map(reference => reference.title), ...context.map(reference => reference.title)])];
  editor.innerHTML = `<form><h3>${isImage ? 'Image variations' : 'Generate an image'}</h3>
    ${references.length ? `<p>Using ${references.map(escapeHTML).join(', ')}</p>` : ''}
    <label>Image model<select name="model" required><option value="">Checking connection…</option></select></label>
    <label>${isImage ? 'What should change?' : 'Image brief'}<textarea name="brief" required rows="3">${escapeHTML(previous?.brief || suggested)}</textarea></label>
    <label>Images<select name="count">${[1, 2, 3, 5].map(count => `<option ${count === (isImage ? 5 : 1) ? 'selected' : ''}>${count}</option>`).join('')}</select></label>
    <div class="actions"><button class="btn primary small" disabled>Generate</button><button class="btn small" type="button" data-editor-cancel>Cancel</button></div><p role="status"></p>
  </form>`;
  const form = editor.querySelector('form');
  const button = form.querySelector('button:not([type])');
  imageModels().then(connection => {
    if (!form.isConnected) return;
    const picker = form.querySelector('select[name=model]');
    Object.entries(connection.models).forEach(([id, label]) => picker.add(new Option(label, id)));
    if (picker.options.length > 1) picker.remove(0);
    if (previous?.model && connection.models[previous.model]) picker.value = previous.model;
    button.disabled = !connection.configured;
    form.querySelector('[role=status]').textContent = connection.configured ? 'Uses API billing for the connected account.' : 'Start the local Kommo server with OPENAI_API_KEY to generate images.';
  });
}

async function imageDataUrl(asset) {
  const url = await mediaUrl(asset.id);
  if (!url) throw new Error('This canvas image could not be read. Import it again.');
  const blob = await (await fetch(url)).blob();
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) throw new Error('Use PNG, JPEG, or WebP images as references.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('A reference image could not be read.'));
    reader.readAsDataURL(blob);
  });
}

async function addImageResults(destination, workspaceId, board, item, settings, images) {
  let added = 0;
  for (const encoded of images) {
    const id = newAssetId();
    const blob = await (await fetch('data:image/jpeg;base64,' + encoded)).blob();
    await storeMedia(id, blob);
    if (workspaceStates[workspaceId] !== destination || !destination.boards?.includes(board)) break;
    const siblings = (board.links || []).filter(link => link.from === item.key &&
      (link.kind === 'generated' || (!link.kind && destination.mediaAssets.some(asset => 'media:' + asset.id === link.to && asset.model)))).length;
    const asset = {
      id, kind: 'image', title: item.title + ' · Image ' + (siblings + 1),
      category: 'Concepts & mood boards', uses: item.node?.stage || item.asset?.uses || '',
      model: settings.model, prompt: settings.brief,
    };
    destination.mediaAssets.push(asset);
    addCanvasAsset(board, id);
    const child = 'media:' + id;
    (board.positions ||= {})[child] = {
      x: item.point.x + 295 + Math.floor(siblings / 3) * 245,
      y: Math.max(18, item.point.y - 220) + (siblings % 3) * 230,
    };
    (board.links ||= []).push({ from: item.key, to: child, kind: 'generated' });
    writeStorage('workbench-v1-' + workspaceId, destination);
    added++;
  }
  return added;
}

async function runCanvasImages(board, item, settings) {
  const batchKey = board;
  if (runningImageBatches.has(batchKey)) return notify('This canvas is already generating images.');
  const destination = state;
  const workspaceId = workspace;
  allAssets();
  runningImageBatches.add(batchKey);
  (board.imageSettings ||= {})[item.key] = { model: settings.model, brief: settings.brief };
  persist();
  refreshCanvas();
  let message;
  try {
    const { context, sources } = generationReferences(board, item);
    const guidance = context.map(reference => [
      reference.title, reference.node?.imagePrompt || reference.detail || reference.asset?.body,
      reference.asset?.colors?.join(', '),
    ].filter(Boolean).join(' · ')).join('\n');
    const response = await fetch('/api/images', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.model, count: settings.count,
        prompt: guidance ? settings.brief + '\n\nCanvas references:\n' + guidance : settings.brief,
        images: await Promise.all(sources.map(reference => imageDataUrl(reference.asset))),
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(result.images)) throw new Error(result.error || 'Start the local Kommo server to generate images.');
    const count = await addImageResults(destination, workspaceId, board, item, settings, result.images);
    message = count ? `${count} image${count === 1 ? '' : 's'} added to the canvas.` : 'This workspace was reset before the images returned.';
  } catch (error) {
    message = error.message || 'Image generation failed.';
  } finally {
    runningImageBatches.delete(batchKey);
    if (state === destination && currentBoard() === board) refreshCanvas();
    notify(message);
  }
}

function submitCanvasGeneration(event, key) {
  const board = currentBoard();
  const item = boardElements(board).find(element => element.key === key);
  if (!item) return;
  const form = new FormData(event.currentTarget);
  const settings = { brief: field(form, 'brief'), model: field(form, 'model'), count: Number(form.get('count')) };
  if (!settings.brief || !settings.model || ![1, 2, 3, 5].includes(settings.count)) return notify('Choose a model and describe the image.');
  runCanvasImages(board, item, settings);
}

function addAnotherImage(board, item) {
  const previous = board.imageSettings?.[item.key];
  if (!previous) return editCanvasElement(board, 'variation');
  return runCanvasImages(board, item, { ...previous, count: 1 });
}

function campaignStarterPanel() {
  return `<h2>Start a campaign</h2><form onsubmit="startCanvasCampaign(event)">
    <label for="starter-name">Campaign name</label><input name="title" id="starter-name" required placeholder="First collection launch">
    <label for="starter-audience">Audience</label><input name="audience" id="starter-audience" required placeholder="People who collect experimental digital art">
    <label for="starter-goal">What should this campaign achieve?</label><textarea name="goal" id="starter-goal" required placeholder="Introduce the collection and invite people to see the release"></textarea>
    <button class="btn primary campaign-save">Build campaign canvas</button></form>`;
}

function startCanvasCampaign(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = field(form, 'title');
  const audience = field(form, 'audience');
  const goal = field(form, 'goal');
  if (!title || !audience || !goal) return notify('Add a campaign name, audience, and goal.');
  const stages = [
    { stage: 'Awareness', title: 'Awareness · Teaser', note: 'Introduce the project with one image and a short hook.', imagePrompt: 'Create a campaign teaser image with one striking visual idea and generous space for a short headline.' },
    { stage: 'Interest', title: 'Interest · Story behind the work', note: 'Share the concept, mood board, or process so people have a reason to follow along.', imagePrompt: 'Create a companion editorial visual that explains the craft or process behind the project.' },
    { stage: 'Action', title: 'Action · Release announcement', note: 'Use the finished artwork and one clear next step.', imagePrompt: 'Create a release announcement image that makes the work the focal point and leaves room for a call to action.' },
  ];
  const nodes = [{ kind: 'Note', title: 'Campaign brief', note: `Audience: ${audience}\nGoal: ${goal}` },
    ...stages.map(stage => ({ kind: 'Stage', ...stage, imagePrompt: `${stage.imagePrompt}\nProject: ${title}\nAudience: ${audience}\nGoal: ${goal}` }))];
  const board = { title, nodes, messages: [], positions: {}, links: [] };
  nodes.forEach((_, index) => {
    board.positions['node:' + index] = { x: 70, y: 50 + index * 150 };
    if (index) board.links.push({ from: 'node:' + (index - 1), to: 'node:' + index });
  });
  boardList().push(board);
  state.activeBoard = boardList().length - 1;
  canvasSelection = '';
  persist();
  switchSurface('boards');
}
