let canvasTool = 'select';
let canvasSelection = '';
let connectionStart = '';
let canvasScroll = null;
let canvasResizeObserver;

function currentBoard() {
  return boardList()[state.activeBoard];
}

function boardElements(board) {
  const assets = (board.assetIds || []).map(id => allAssets().find(asset => asset.id === id)).filter(Boolean);
  return [
    ...board.nodes.map((node, index) => ({ key: 'node:' + index, kind: node.kind, title: node.title, detail: node.note, node, index })),
    ...assets.map(asset => ({ key: 'media:' + asset.id, kind: asset.kind, title: asset.title, detail: asset.uses, asset })),
    ...(board.requests || []).map((request, index) => request.sourceAssetId ? null : ({
      key: 'request:' + index, kind: 'Generation request', title: request.title,
      detail: (request.variationCount ? request.variationCount + ' options · ' : '') + 'Awaiting model connection',
      request, index,
    })),
  ].filter(Boolean).map((item, index) => ({
    ...item,
    point: board.positions?.[item.key] || { x: 50 + (index % 3) * 255, y: 55 + Math.floor(index / 3) * 225 },
  }));
}

function elementContent(item, board) {
  if (item.kind === 'image') {
    const palettes = upstreamElements(board, item.key).filter(reference => reference.kind === 'palette');
    return `<img class="freeform-image" data-media="${item.asset.id}" alt="${escapeHTML(item.title)}" draggable="false">
      ${palettes.map(palette => `<div class="linked-palette"><span>Palette · ${escapeHTML(palette.title)}</span>
        <div class="swatches">${palette.asset.colors.map(color => `<i style="background:${color}" title="${color}"></i>`).join('')}</div></div>`).join('')}
      <div class="image-node-actions"><button class="btn small node-variation" type="button" data-node-action="variation">Generate</button><button class="btn small node-variation" type="button" data-node-action="another" title="Generate one more image" aria-label="Generate one more image">＋</button></div>`;
  }
  if (item.kind === 'video' || item.kind === 'audio') return `<${item.kind} data-media="${item.asset.id}" controls preload="metadata" aria-label="${escapeHTML(item.title)}"></${item.kind}>`;
  if (item.kind === 'Stage') return `<p>${escapeHTML(item.detail)}</p><button class="btn small node-stage-generate" type="button" data-node-action="variation">Generate image</button>`;
  if (item.kind === 'palette') return `<div class="swatches">${item.asset.colors.map(color => `<i style="background:${color}" title="${color}"></i>`).join('')}</div><p>${escapeHTML(item.asset.body || '')}</p>`;
  return item.detail || item.asset?.body ? `<p>${escapeHTML(item.asset?.body || item.detail)}</p>` : '';
}

function renderFreeform(board) {
  const items = boardElements(board);
  const width = Math.max(850, ...items.map(item => item.point.x + 280));
  const height = Math.max(640, ...items.map(item => item.point.y + 320));
  const tools = [
    ['select', 'Select', '↖'], ['pan', 'Pan', '✋'], ['text', 'Text', 'T'], ['connect', 'Connect', '↗'],
  ].map(([id, label, icon]) => `<button type="button" class="canvas-icon" data-canvas-tool="${id}" aria-label="${label}" title="${label}" aria-pressed="false">${icon}</button>`).join('');
  return `<div class="freeform">
    <div class="freeform-toolbar" role="toolbar" aria-label="Canvas tools">
      ${isArtistWorkspace() ? `<button class="canvas-icon" id="sidebar-toggle" type="button" aria-label="${sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}" aria-expanded="${!sidebarHidden}" onclick="toggleCreatorSidebar()" title="Toggle sidebar">◧</button>` : ''}
      ${tools}<label class="canvas-icon freeform-import" title="Add image">▧<input type="file" accept="image/*" multiple aria-label="Add image to canvas"></label>
      <button class="canvas-icon" onclick="openPanel('asset-attach')" aria-label="Asset library" title="Asset library">▤</button>
      <button class="canvas-icon" onclick="openPanel('workspace-node')" aria-label="Add element" title="Add element">＋</button>
      <button class="canvas-icon contextual-tool" data-canvas-action="inspect" aria-label="Edit element" title="Edit element" disabled>✎</button>
      <button class="canvas-icon contextual-tool" data-canvas-action="unlink" aria-label="Remove incoming links" title="Remove incoming links" disabled>×</button>
    </div>
    <p class="freeform-help" role="status"></p>
    <div class="freeform-scroll" tabindex="0" aria-label="Freeform canvas">
      <div class="freeform-plane" style="min-width:${width}px;min-height:${height}px">
        <canvas class="freeform-edges" aria-hidden="true"></canvas>
        ${items.map(item => `<article tabindex="0" class="freeform-node ${item.kind === 'image' ? 'freeform-photo' : ''}" data-element="${item.key}" style="left:${item.point.x}px;top:${item.point.y}px" aria-label="${escapeHTML(item.title)}">
          <header><span class="label">${escapeHTML(item.kind)}</span><strong>${escapeHTML(item.title)}</strong></header>
          <button class="node-port node-port-in" type="button" data-port="in" aria-label="Connect into ${escapeHTML(item.title)}" title="Incoming connection"></button>
          <button class="node-port node-port-out" type="button" data-port="out" aria-label="Connect from ${escapeHTML(item.title)}" title="Drag to another element"></button>
          ${elementContent(item, board)}
          <div class="node-editor" hidden></div>
        </article>`).join('')}
      </div>
    </div>
  </div>`;
}

function makeCanvasRoom(plane, board) {
  const horizontalGap = 16;
  const verticalGap = 28;
  const elements = new Map(boardElements(board).map(item => [item.key, item.point]));
  const cards = [...plane.querySelectorAll('[data-element]')].map(node => ({
    node,
    ...elements.get(node.dataset.element),
    width: node.offsetWidth,
    height: node.offsetHeight,
  })).sort((a, b) => a.y - b.y);

  // Resolve from the saved positions each time so closing an editor gives the room back.
  const placed = [];
  let width = 850;
  let height = 640;
  for (const card of cards) {
    let top = card.y;
    const neighbors = placed.filter(other => card.x < other.x + other.width + horizontalGap &&
      other.x < card.x + card.width + horizontalGap).sort((a, b) => a.top - b.top);
    for (const other of neighbors) {
      if (top + card.height + verticalGap <= other.top) break;
      if (top < other.bottom + verticalGap) top = other.bottom + verticalGap;
    }
    const bottom = top + card.height;
    placed.push({ x: card.x, width: card.width, top, bottom });
    const leftStyle = card.x + 'px';
    const topStyle = top + 'px';
    if (card.node.style.left !== leftStyle) card.node.style.left = leftStyle;
    if (card.node.style.top !== topStyle) card.node.style.top = topStyle;
    width = Math.max(width, card.x + card.width + 56);
    height = Math.max(height, bottom + 96);
  }
  const widthStyle = width + 'px';
  const heightStyle = height + 'px';
  if (plane.style.minWidth !== widthStyle) plane.style.minWidth = widthStyle;
  if (plane.style.minHeight !== heightStyle) plane.style.minHeight = heightStyle;
}

function drawConnections(plane, board, pending) {
  const canvas = plane.querySelector('.freeform-edges');
  const width = plane.clientWidth;
  const height = plane.clientHeight;
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  }
  const context = canvas.getContext('2d');
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  context.strokeStyle = '#739367';
  context.fillStyle = '#739367';
  context.lineWidth = 2;
  const nodes = new Map([...plane.querySelectorAll('[data-element]')].map(node => [node.dataset.element, node]));
  const planeRect = plane.getBoundingClientRect();
  const portCenter = (node, direction) => {
    const bounds = node.querySelector('[data-port="' + direction + '"]').getBoundingClientRect();
    return { x: bounds.left + bounds.width / 2 - planeRect.left, y: bounds.top + bounds.height / 2 - planeRect.top };
  };
  const drawEdge = (source, target, cursor) => {
    if (!source || (!target && !cursor)) return;
    const start = portCenter(source, 'out');
    const end = target ? portCenter(target, 'in') : cursor;
    const bend = Math.max(18, Math.min(160, Math.abs(end.y - start.y) * 0.45 + Math.abs(end.x - start.x) * 0.2));
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.bezierCurveTo(start.x, start.y + bend, end.x, end.y - bend, end.x, end.y);
    context.stroke();
    if (!target) return;
    context.beginPath();
    context.moveTo(end.x, end.y - 7);
    context.lineTo(end.x - 5, end.y - 16);
    context.lineTo(end.x + 5, end.y - 16);
    context.closePath();
    context.fill();
  };
  for (const { from, to } of board.links || []) drawEdge(nodes.get(from), nodes.get(to));
  if (pending?.point) {
    context.setLineDash([5, 4]);
    drawEdge(nodes.get(pending.from), null, pending.point);
  }
}

function syncCanvasTools(root, board) {
  const item = boardElements(board).find(element => element.key === canvasSelection);
  if (!item) canvasSelection = '';
  for (const tool of root.querySelectorAll('[data-canvas-tool]')) tool.setAttribute('aria-pressed', tool.dataset.canvasTool === canvasTool);
  for (const node of root.querySelectorAll('[data-element]')) node.classList.toggle('selected', node.dataset.element === canvasSelection);
  root.dataset.tool = canvasTool;
  root.querySelector('[data-canvas-action="inspect"]').disabled = !item;
  root.querySelector('[data-canvas-action="unlink"]').disabled = !(board.links || []).some(link => link.to === canvasSelection);
  const help = {
    select: item ? item.title + ' selected' : 'Drop images here or drag an element to move it.',
    pan: 'Drag to move around the canvas.',
    text: 'Click an empty spot to place a text element.',
    connect: connectionStart ? 'Now select the target element.' : 'Select the source element, then the target.',
  };
  root.querySelector('.freeform-help').textContent = runningImageBatches.has(board) ? 'Generating images…' : help[canvasTool];
}

function linkElements(board, from, to) {
  if (!from || !to || from === to) return false;
  const links = board.links ||= [];
  if (links.some(link => link.from === from && link.to === to)) return false;
  links.push({ from, to, kind: 'reference' });
  persist();
  return true;
}

function refreshCanvas() {
  rememberCanvasScroll();
  render();
}

function editCanvasElement(board, mode = 'details') {
  const item = boardElements(board).find(element => element.key === canvasSelection);
  if (!item) return;
  const card = [...document.querySelectorAll('.freeform-node')].find(node => node.dataset.element === item.key);
  const editor = card?.querySelector('.node-editor');
  if (!editor) return;
  const open = document.querySelector('.node-editor:not([hidden])');
  if (open && open !== editor) { open.hidden = true; open.replaceChildren(); }
  if (!editor.hidden && editor.dataset.mode === mode) { editor.querySelector('input,textarea')?.focus(); return; }
  editor.dataset.mode = mode;
  editor.hidden = false;
  if (mode === 'variation') {
    renderGenerationForm(editor, board, item);
  } else {
    const detail = item.node?.note ?? item.request?.brief ?? item.asset?.uses ?? '';
    const colors = item.kind === 'palette' ? `<div class="inline-colors">${item.asset.colors.map((color, index) => `<input aria-label="Color ${index + 1}" type="color" name="color" value="${escapeHTML(color)}">`).join('')}</div>` : '';
    editor.innerHTML = `<form><label>${item.kind === 'Note' ? 'Text' : 'Name'}<input name="title" required value="${escapeHTML(item.title)}"></label>
      <label>${item.request ? 'Brief' : item.asset ? 'Intended use' : 'Additional context'}<textarea name="detail" rows="3">${escapeHTML(detail)}</textarea></label>${colors}
      <div class="actions"><button class="btn primary small">Save</button><button class="btn small" type="button" data-editor-cancel>Cancel</button></div></form>`;
  }
  editor.querySelector('[data-editor-cancel]').addEventListener('click', () => {
    editor.hidden = true;
    editor.replaceChildren();
    card.dispatchEvent(new Event('canvas-layout', { bubbles: true }));
    card.focus();
  });
  editor.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    if (mode === 'variation') return submitCanvasGeneration(event, item.key);
    const form = new FormData(event.currentTarget);
    const title = field(form, 'title');
    if (!title) return notify('Enter a name before saving.');
    const target = item.node || item.asset || item.request;
    target.title = title;
    const detailKey = item.node ? 'note' : item.request ? 'brief' : 'uses';
    target[detailKey] = field(form, 'detail');
    if (item.kind === 'palette') target.colors = form.getAll('color').filter(color => /^#[a-f0-9]{6}$/i.test(color));
    persist();
    refreshCanvas();
  });
  card.dispatchEvent(new Event('canvas-layout', { bubbles: true }));
  editor.querySelector('input,textarea')?.focus({ preventScroll: true });
  editor.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function rememberCanvasScroll() {
  const scroller = document.querySelector('.freeform-scroll');
  if (scroller) canvasScroll = { board: currentBoard(), x: scroller.scrollLeft, y: scroller.scrollTop };
}

function mountFreeform() {
  canvasResizeObserver?.disconnect();
  const root = document.querySelector('.freeform');
  if (!root) return;
  const board = currentBoard();
  const plane = root.querySelector('.freeform-plane');
  const scroller = root.querySelector('.freeform-scroll');
  let drag;
  let panDrag;
  let portDrag;
  let ignoreClick = false;
  if (canvasScroll?.board === board) scroller.scrollTo(canvasScroll.x, canvasScroll.y);
  scroller.addEventListener('scroll', rememberCanvasScroll, { passive: true });
  const redraw = () => { if (plane.isConnected) drawConnections(plane, board, portDrag); };
  const reflow = () => {
    if (!plane.isConnected) return;
    if (!drag?.moved) makeCanvasRoom(plane, board);
    redraw();
  };
  reflow();
  canvasResizeObserver = new ResizeObserver(reflow);
  canvasResizeObserver.observe(plane);
  plane.querySelectorAll('[data-element]').forEach(node => canvasResizeObserver.observe(node));
  root.addEventListener('load', reflow, true);
  root.addEventListener('loadedmetadata', reflow, true);
  root.addEventListener('canvas-layout', reflow);
  syncCanvasTools(root, board);
  const pointAt = (event) => {
    const rect = plane.getBoundingClientRect();
    return { x: Math.max(0, event.clientX - rect.left), y: Math.max(0, event.clientY - rect.top) };
  };
  root.addEventListener('click', event => {
    if (ignoreClick) { ignoreClick = false; return; }
    if (event.target.closest('.node-editor')) return;
    const port = event.target.closest('[data-port]');
    if (port) {
      const key = port.closest('[data-element]').dataset.element;
      if (port.dataset.port === 'out') {
        canvasTool = 'connect';
        connectionStart = key;
        canvasSelection = key;
        syncCanvasTools(root, board);
      } else if (connectionStart && linkElements(board, connectionStart, key)) {
        canvasSelection = key;
        connectionStart = '';
        canvasTool = 'select';
        refreshCanvas();
      }
      return;
    }
    const localAction = event.target.closest('[data-node-action]');
    if (localAction) {
      canvasSelection = localAction.closest('[data-element]').dataset.element;
      if (localAction.dataset.nodeAction === 'another') {
        const item = boardElements(board).find(element => element.key === canvasSelection);
        if (item) return addAnotherImage(board, item);
      }
      return editCanvasElement(board, localAction.dataset.nodeAction);
    }
    const tool = event.target.closest('[data-canvas-tool]')?.dataset.canvasTool;
    if (tool) {
      canvasTool = tool;
      connectionStart = '';
      syncCanvasTools(root, board);
      return;
    }
    const action = event.target.closest('[data-canvas-action]')?.dataset.canvasAction;
    if (action === 'inspect') return editCanvasElement(board);
    if (action === 'unlink') {
      board.links = (board.links || []).filter(link => link.to !== canvasSelection);
      persist();
      refreshCanvas();
      return;
    }
    if (!plane.contains(event.target) || event.target.closest('audio,video') || canvasTool === 'pan') return;
    const key = event.target.closest('[data-element]')?.dataset.element;
    if (!key && canvasTool === 'text') {
      const position = pointAt(event);
      board.nodes.push({ kind: 'Note', title: 'Text', note: '' });
      canvasSelection = 'node:' + (board.nodes.length - 1);
      (board.positions ||= {})[canvasSelection] = position;
      canvasTool = 'select';
      persist();
      rememberCanvasScroll();
      render();
      return editCanvasElement(board);
    }
    if (key && canvasTool === 'connect') {
      if (!connectionStart) connectionStart = key;
      else if (key !== connectionStart) {
        const linked = linkElements(board, connectionStart, key);
        canvasSelection = key;
        connectionStart = '';
        canvasTool = 'select';
        if (linked) return refreshCanvas();
      }
    }
    canvasSelection = key || '';
    syncCanvasTools(root, board);
  });
  plane.addEventListener('dblclick', event => {
    const node = event.target.closest('[data-element]');
    if (canvasTool !== 'select' || !node || event.target.closest('video,audio,button,.node-editor')) return;
    canvasSelection = node.dataset.element;
    syncCanvasTools(root, board);
    editCanvasElement(board, canvasSelection.startsWith('media:') && boardElements(board).find(item => item.key === canvasSelection)?.kind === 'image' ? 'variation' : 'details');
  });
  plane.addEventListener('pointerdown', event => {
    ignoreClick = false;
    const element = event.target.closest('[data-element]');
    if (canvasTool === 'pan' && event.button === 0 && !event.target.closest('audio,video,button,.node-editor')) {
      panDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: scroller.scrollLeft, top: scroller.scrollTop };
      plane.setPointerCapture(event.pointerId);
      return;
    }
    const port = event.target.closest('[data-port="out"]');
    if (port && element && event.button === 0) {
      canvasSelection = element.dataset.element;
      canvasTool = 'connect';
      connectionStart = canvasSelection;
      portDrag = { from: canvasSelection, id: event.pointerId, origin: pointAt(event), point: null };
      port.setPointerCapture(event.pointerId);
      syncCanvasTools(root, board);
      return;
    }
    if (canvasTool !== 'select' || !element || event.button !== 0 || event.target.closest('audio,video,button,.node-editor')) return;
    canvasSelection = element.dataset.element;
    syncCanvasTools(root, board);
    drag = { element, id: event.pointerId, origin: pointAt(event), x: element.offsetLeft, y: element.offsetTop, moved: false };
    element.setPointerCapture(event.pointerId);
  });
  plane.addEventListener('pointermove', event => {
    if (panDrag?.id === event.pointerId) {
      scroller.scrollTo(panDrag.left + panDrag.x - event.clientX, panDrag.top + panDrag.y - event.clientY);
      return;
    }
    if (portDrag?.id === event.pointerId) {
      const point = pointAt(event);
      if (portDrag.point || Math.hypot(point.x - portDrag.origin.x, point.y - portDrag.origin.y) > 4) portDrag.point = point;
      redraw();
      return;
    }
    if (drag?.id !== event.pointerId) return;
    const point = pointAt(event);
    const dx = point.x - drag.origin.x;
    const dy = point.y - drag.origin.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.element.style.left = Math.max(0, Math.min(plane.clientWidth - drag.element.offsetWidth - 8, drag.x + dx)) + 'px';
    drag.element.style.top = Math.max(0, Math.min(plane.clientHeight - drag.element.offsetHeight - 8, drag.y + dy)) + 'px';
    redraw();
  });
  const endDrag = event => {
    if (panDrag?.id === event.pointerId) { panDrag = null; return; }
    if (portDrag?.id === event.pointerId) {
      const { from, point } = portDrag;
      portDrag = null;
      if (!point) return redraw();
      ignoreClick = true;
      const hit = event.type === 'pointerup' && document.elementFromPoint(event.clientX, event.clientY);
      const node = hit && hit.closest('[data-element]');
      const to = node && plane.contains(node) ? node.dataset.element : '';
      const linked = linkElements(board, from, to);
      connectionStart = '';
      canvasTool = 'select';
      if (linked) {
        canvasSelection = to;
        refreshCanvas();
      } else {
        redraw();
        syncCanvasTools(root, board);
      }
      return;
    }
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) {
      (board.positions ||= {})[drag.element.dataset.element] = { x: drag.element.offsetLeft, y: drag.element.offsetTop };
      ignoreClick = true;
      persist();
    }
    drag = null;
    reflow();
  };
  plane.addEventListener('pointerup', endDrag);
  plane.addEventListener('pointercancel', endDrag);
  plane.addEventListener('keydown', event => {
    const node = event.target.closest('[data-element]');
    const shifts = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
    if (!node || event.target !== node) return;
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); node.click(); }
    const shift = shifts[event.key];
    if (!shift || canvasTool !== 'select') return;
    event.preventDefault();
    const x = Math.max(0, Math.min(plane.clientWidth - node.offsetWidth - 8, node.offsetLeft + shift[0]));
    const y = Math.max(0, Math.min(plane.clientHeight - node.offsetHeight - 8, node.offsetTop + shift[1]));
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    (board.positions ||= {})[node.dataset.element] = { x, y };
    persist();
    reflow();
  });
  root.querySelector('input[type="file"]').addEventListener('change', event => {
    const point = { x: scroller.scrollLeft + 60, y: scroller.scrollTop + 55 };
    placeCanvasImages(board, [...event.target.files], point);
  });
  plane.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    plane.classList.add('drop-ready');
  });
  plane.addEventListener('dragleave', event => {
    if (!plane.contains(event.relatedTarget)) plane.classList.remove('drop-ready');
  });
  plane.addEventListener('drop', event => {
    event.preventDefault();
    plane.classList.remove('drop-ready');
    placeCanvasImages(board, [...event.dataTransfer.files], pointAt(event));
  });
}

async function placeCanvasImages(board, files, point) {
  const images = files.filter(file => file.type.startsWith('image/'));
  if (!images.length) return notify('Choose an image file to place on the canvas.');
  const destination = state;
  const workspaceId = workspace;
  const assets = allAssets();
  let failures = 0;
  for (const [index, file] of images.entries()) {
    const id = newAssetId();
    try { await storeMedia(id, file); }
    catch { failures++; continue; }
    if (workspaceStates[workspaceId] !== destination || !destination.boards?.includes(board)) return;
    assets.push({ id, title: file.name, file: file.name, kind: 'image', category: 'Concepts & mood boards', uses: '' });
    addCanvasAsset(board, id);
    (board.positions ||= {})['media:' + id] = { x: point.x + index * 24, y: point.y + index * 24 };
    if (state === destination && currentBoard() === board) canvasSelection = 'media:' + id;
  }
  writeStorage('workbench-v1-' + workspaceId, destination);
  if (state === destination && currentBoard() === board) { rememberCanvasScroll(); render(); }
  if (failures) notify(failures + ' image file(s) could not be stored locally.');
}

function upstreamElements(board, key) {
  const pending = [key];
  const seen = new Set(pending);
  while (pending.length) {
    const target = pending.pop();
    for (const link of board.links || []) {
      if (link.to !== target || seen.has(link.from)) continue;
      seen.add(link.from);
      pending.push(link.from);
    }
  }
  seen.delete(key);
  return boardElements(board).filter(item => seen.has(item.key));
}
