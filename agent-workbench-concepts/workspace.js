const workspaceRoles = [
  { id: 'planner', name: 'Marketing planner', icon: '↗', now: 'Reviewing audience research', next: 'Prepare tomorrow’s briefs', time: 'Tomorrow · 9:00 am' },
  { id: 'creator', name: 'Content creator', icon: '✧', now: 'Draft at review', next: 'Revise the draft after feedback', time: 'After review' },
  { id: 'editor', name: 'Editor & analyst', icon: '◎', now: 'Checking the weekly report', next: 'Review the video brief', time: 'Tomorrow · 11:00 am' },
];
const defaultSections = ['review', 'team', 'outputs'];
const sessionFiles = new Map();
const field = (form, key) => String(form.get(key) || '').trim();
const workspaceProfile = () => workspaceProfiles[workspace];
const isArtistWorkspace = () => workspace === 'artist' || workspaceProfile()?.template === 'artist';
const usesSamples = () => workspaceProfile()?.template !== 'blank';

function outputExamples() {
  const artist = isArtistWorkspace();
  return [
    { category: 'Social posts', title: artist ? 'First study · Process post' : 'Workshop launch · Social post', file: 'social-post.md', body: artist ? 'From sketch to finished piece. Share one decision that shaped the work and invite a conversation.' : 'Introduce the strategy workshop with a founder note and a short invitation.' },
    { category: 'Website', title: 'Landing page brief', file: 'landing-page-brief.md', body: 'Hero image, a concise description, and one primary call to action.' },
    { category: 'Video', title: '30-second storyboard', file: 'video-storyboard.md', body: '00:00 Open with the subject. 00:08 Show the process. 00:23 End with the reveal.' },
    { category: 'Concepts & mood boards', title: 'Visual direction notes', file: 'visual-direction.md', body: 'Muted green, warm paper, and restrained typography. Use reference images to support the composition.' },
  ];
}

function commandView() {
  const sample = usesSamples();
  const sections = workspaceProfile()?.sections || defaultSections;
  const artist = isArtistWorkspace();
  const review = [
    { show: !state.approved, title: artist ? 'Review the process post' : 'Review the workshop launch post', role: 'Content creator', action: 'review', detail: 'Draft ready for edits or approval' },
    { show: !state.plan, title: artist ? 'Choose the release sequence' : 'Approve the weekly content sequence', role: 'Marketing planner', action: 'plan', detail: 'Proposed plan ready for a decision' },
  ].filter(item => sample && item.show);
  const reviews = review.map(item => `<div class="queue-row"><div><h3>${item.title}</h3><p>${item.role} · ${item.detail}</p></div><button class="btn small primary" onclick="openPanel('${item.action}')">Review ↗</button></div>`).join('');
  return bar() + `<div class="content operator">
    <div class="heading"><div><span class="label">Command center</span><h1>${escapeHTML(names[workspace])}</h1><p>${review.length ? review.length + ' items need your attention.' : 'You’re caught up on reviews.'}</p></div>
    <div class="actions"><button class="btn" onclick="openPanel('workspace-setup')">Customize</button><button class="btn primary" onclick="openPanel('new')">＋ Assign task</button></div></div>
    ${sections.includes('review') ? `<section><div class="section-title"><h2>Needs your attention</h2></div><div class="card operator-card">${reviews || '<p>No pending reviews.</p>'}</div></section>` : ''}
    ${sections.includes('team') ? `<section><div class="section-title"><h2>Agent roster</h2>${sample ? '<span class="label">Sample schedule</span>' : ''}</div>
      <div class="card operator-card"><div class="roster-head"><span>Agent</span><span>Current status</span><span>Up next</span></div>
      ${sample ? workspaceRoles.map(role => `<button class="roster-row" onclick="openPanel('${role.id}')"><strong>${role.icon} &nbsp; ${role.name}</strong><span>${role.now}</span><span>${role.next}<small>${role.time}</small></span></button>`).join('') : '<p>Add an agent to a canvas to plan its first assignment.</p>'}</div></section>` : ''}
    ${sections.includes('outputs') ? `<section><div class="section-title"><h2>Agent outputs</h2><button class="btn small" onclick="showAssetLibrary()">Open asset library ↗</button></div>
      <div class="output-grid">${outputCards()}</div></section>` : ''}
  </div>`;
}

function switchSurface(next) {
  surface = next;
  campaignOpen = false;
  if (next === 'boards') concept = 1;
  closePanel();
  render();
}

function boardList() {
  return state.boards ||= [];
}

function boardView() {
  const boards = boardList();
  const board = boards[state.activeBoard];
  if (isArtistWorkspace()) return creatorCanvasView(boards, board);
  return bar() + `<div class="content operator">
    <div class="heading"><div><span class="label">Living Canvas</span><h1>Your canvases</h1></div><button class="btn primary" onclick="openPanel('workspace-board')">＋ Blank canvas</button></div>
    ${boards.length ? `<label for="board-picker">Open canvas</label>
      <select id="board-picker" class="work-select" onchange="chooseBoard(this.value)">${boards.map((item, index) => `<option value="${index}" ${index === state.activeBoard ? 'selected' : ''}>${escapeHTML(item.title)}</option>`).join('')}</select>` : '<div class="card operator-card"><p>Create a blank canvas to add agents, files, and notes.</p></div>'}
    ${board ? boardContents(board) : ''}
  </div>`;
}

function boardContents(board) {
  const agents = board.nodes.filter(item => item.kind === 'Agent');
  return `<div class="board-shell ${isArtistWorkspace() && !canvasChatOpen ? 'board-chat-hidden' : ''}">
    <section class="board-area">
      ${isArtistWorkspace() ? '' : `<header><h2>${escapeHTML(board.title)}</h2></header>`}
      ${renderFreeform(board)}
    </section>
    <aside class="board-chat card">
      <h2>Canvas chat</h2><p>Messages are saved with this canvas. Agent replies require a live connection.</p>
      <div class="board-history">${board.messages.map(message => `<div><small>To ${escapeHTML(message.to)}</small><p>${escapeHTML(message.text)}</p></div>`).join('') || '<p>No messages yet.</p>'}</div>
      ${agents.length ? `<form onsubmit="saveWorkspaceItem(event, 'chat')"><label for="board-agent">Agent</label><select id="board-agent" name="to" class="work-select">${agents.map(agent => `<option>${escapeHTML(agent.title)}</option>`).join('')}</select><label for="board-message">Message</label><textarea id="board-message" name="message" required placeholder="Ask about this canvas or give direction"></textarea><button class="btn primary small">Save message</button></form>` : '<p>Add an agent to start a conversation.</p>'}
    </aside>
    ${isArtistWorkspace() ? `<button id="canvas-chat-toggle" class="chat-bubble" type="button" aria-label="${canvasChatOpen ? 'Close chat' : 'Open chat'}" aria-expanded="${canvasChatOpen}" onclick="toggleCanvasChat()"><span aria-hidden="true">${canvasChatOpen ? '×' : '•••'}</span></button>` : ''}
  </div>`;
}

function chooseBoard(index) {
  if (!boardList()[index]) return;
  state.activeBoard = Number(index);
  canvasSelection = '';
  connectionStart = '';
  canvasTool = 'select';
  persist();
  render();
}

function memoryList() {
  if (!state.memoryNotes) {
    state.memoryNotes = usesSamples() ? [
      { title: 'Audience', body: 'People interested in the process and decisions behind the work.', links: [1] },
      { title: 'Voice', body: 'Use concrete examples. Explain choices clearly.', links: [2] },
      { title: 'Current focus', body: 'Share a useful idea and invite a conversation.', links: [0] },
    ] : [];
  }
  return state.memoryNotes;
}

function memoryView() {
  const notes = memoryList();
  const index = state.activeMemory || 0;
  const current = notes[index];
  const related = current ? notes.map((note, id) => ({ note, id })).filter(({ note, id }) => id !== index && (current.links.includes(id) || note.links.includes(index))) : [];
  return bar() + `<div class="content operator"><div class="heading"><div><span class="label">Workspace knowledge</span><h1>Linked memory</h1><p>Open a note to trace related context and backlinks.</p></div><button class="btn primary" onclick="openPanel('workspace-memory')">＋ Add note</button></div>
    <div class="memory-shell">
      <div class="card operator-card">${notes.map((note, id) => `<button class="nav ${id === index ? 'active' : ''}" onclick="chooseMemory(${id})">${escapeHTML(note.title)}</button>`).join('') || '<p>No notes yet.</p>'}</div>
      <div class="memory-graph">${current ? `<article class="card operator-card"><span class="label">Selected note</span><h2>${escapeHTML(current.title)}</h2><p>${escapeHTML(current.body)}</p><button class="text-btn" onclick="openPanel('workspace-memory-edit')">Edit note & links</button></article>
        <div class="memory-links">${related.map(({ note, id }) => `<button class="card board-node" onclick="chooseMemory(${id})"><span class="label">${current.links.includes(id) ? 'Linked note' : 'Backlink'}</span><strong>${escapeHTML(note.title)}</strong></button>`).join('') || '<p>No linked notes.</p>'}</div>` : ''}</div>
    </div></div>`;
}

function chooseMemory(index) {
  state.activeMemory = index;
  persist();
  render();
}

function workspacePanel(type) {
  if (type === 'workspace-modules') return modulesPanel();
  const input = (id, label, value = '') => `<label for="${id}">${label}</label><input id="${id}" name="${id}" required value="${escapeHTML(value)}">`;
  const output = type.startsWith('workspace-output:') ? outputExamples()[Number(type.split(':')[1])] : null;
  if (output) return `<span class="label">${output.category} · Sample output</span><h2>${output.title}</h2><div class="card"><p>${output.body}</p></div><button class="btn primary" onclick="downloadExample(${Number(type.split(':')[1])})">Download ${output.file}</button>`;
  if (type.startsWith('workspace-node-view:')) {
    const node = boardList()[state.activeBoard]?.nodes[Number(type.split(':')[1])];
    if (!node) return '';
    return `<span class="label">${node.kind}</span><h2>${escapeHTML(node.title)}</h2><p>${escapeHTML(node.note || '')}</p>
      ${node.kind === 'File' ? (sessionFiles.has(node.fileKey) ? `<a class="btn" href="${sessionFiles.get(node.fileKey)}" download="${escapeHTML(node.title)}">Download file</a>` : '<p>File reference saved. Attachments are available during the browser session in which they were added.</p>') : ''}
      ${node.kind === 'Agent' && node.role ? `<button class="btn" onclick="openPanel('${node.role}')">Inspect role</button>` : ''}`;
  }
  const edit = type === 'workspace-memory-edit';
  const selected = edit ? memoryList()[state.activeMemory || 0] : null;
  const sections = workspaceProfile()?.sections || defaultSections;
  const panels = {
    'workspace-create': ['Create a workspace', `${input('title', 'Workspace name')}<label for="workspace-purpose">What are you working on?</label><textarea id="workspace-purpose" name="purpose"></textarea><label for="workspace-template">Starting template</label><select id="workspace-template" name="template"><option value="blank">Blank</option><option value="business">Business operations</option><option value="artist">Creative practice</option></select>`],
    'workspace-setup': ['Customize your workspace', `${input('title', 'Workspace name', names[workspace])}<label for="workspace-purpose">What are you working on?</label><textarea name="purpose" id="workspace-purpose">${escapeHTML(workspaceProfile()?.purpose || '')}</textarea><label for="workspace-start">Start in</label><select name="start" id="workspace-start">${['Command center', 'Living Canvas', 'Editorial studio'].map((view, index) => `<option value="${index}" ${(workspaceProfile()?.start ?? 0) === index ? 'selected' : ''}>${view}</option>`).join('')}</select><fieldset class="model-capabilities"><legend>Command center sections</legend>${defaultSections.map((section, index) => `<label><input type="checkbox" name="sections" value="${section}" ${sections.includes(section) ? 'checked' : ''}> ${['Reviews','Agent roster','Outputs'][index]}</label>`).join('')}</fieldset>`],
    'workspace-board': ['New blank canvas', input('title', 'Canvas name')],
    'workspace-node': ['Add to canvas', `<label for="node-type">Type</label><select id="node-type" name="kind" onchange="updateNodeInputs(this.value)"><option>Agent</option><option>File</option><option>Note</option></select><div id="node-label">${input('title', 'Name')}</div><div id="node-role"><label for="agent-role">Import a workspace role</label><select name="role" id="agent-role" onchange="fillAgentName(this.value)"><option value="">Custom agent</option>${workspaceRoles.map(role => `<option value="${role.id}">${role.name}</option>`).join('')}</select></div><div id="node-file" hidden><label for="attachment">Local file</label><input type="file" id="attachment" name="attachment"></div><label for="node-note">Notes</label><textarea id="node-note" name="note"></textarea>`],
    'workspace-memory': [edit ? 'Edit memory note' : 'New memory note', `${input('title','Note title',selected?.title || '')}<label for="note-body">Note</label><textarea name="body" id="note-body" required>${escapeHTML(selected?.body || '')}</textarea><fieldset class="model-capabilities"><legend>Link existing notes</legend>${memoryList().map((note, index) => note === selected ? '' : `<label><input type="checkbox" name="links" value="${index}" ${selected?.links.includes(index) ? 'checked' : ''}> ${escapeHTML(note.title)}</label>`).join('') || '<p>Add more notes to link them.</p>'}</fieldset>`],
  };
  const [title, fields] = panels[edit ? 'workspace-memory' : type];
  return `<h2>${title}</h2><form onsubmit="saveWorkspaceItem(event, '${type}')">${fields}<button class="btn primary campaign-save">Save</button></form>`;
}

function fillAgentName(roleId) {
  const role = workspaceRoles.find(item => item.id === roleId);
  if (role) document.getElementById('title').value = role.name;
}

function updateNodeInputs(kind) {
  document.getElementById('node-role').hidden = kind !== 'Agent';
  document.getElementById('node-file').hidden = kind !== 'File';
  document.getElementById('node-label').hidden = kind === 'File';
  document.getElementById('title').required = kind !== 'File';
  document.getElementById('attachment').required = kind === 'File';
}

function saveWorkspaceItem(event, type) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = field(form, 'title');
  if (!title && !['workspace-node', 'chat'].includes(type)) return notify('Enter a name before saving.');
  if (type === 'workspace-create') {
    const id = 'custom-' + Date.now();
    const template = field(form, 'template');
    workspaceProfiles[id] = { title, purpose: field(form, 'purpose'), template, start: template === 'artist' ? 1 : 0 };
    workspaceStates[id] = emptyState();
    activateWorkspace(id);
  } else if (type === 'workspace-setup') {
    const profile = workspaceProfiles[workspace] ||= {};
    Object.assign(profile, { title, purpose: field(form, 'purpose'), start: Number(form.get('start')), sections: form.getAll('sections') });
  } else if (type === 'workspace-board') {
    boardList().push({ title, nodes: [], messages: [] });
    state.activeBoard = boardList().length - 1;
    surface = 'boards';
  } else if (type === 'workspace-node') {
    const board = boardList()[state.activeBoard];
    if (!board) return;
    const kind = field(form, 'kind');
    const node = { kind, title, note: field(form, 'note') };
    if (kind === 'File') {
      const file = form.get('attachment');
      if (!file?.name) return notify('Choose a file.');
      return importMedia(event, file, node.note);
    } else if (kind === 'Agent') node.role = field(form, 'role');
    if (!node.title) return notify('Enter a name before saving.');
    board.nodes.push(node);
  } else if (type === 'chat') {
    const message = field(form, 'message');
    if (!message) return;
    boardList()[state.activeBoard].messages.push({ to: field(form, 'to'), text: message });
  } else {
    const notes = memoryList();
    const body = field(form, 'body');
    if (!body) return notify('Write a note before saving.');
    const note = { title, body, links: form.getAll('links').map(Number) };
    if (type === 'workspace-memory-edit') notes[state.activeMemory || 0] = note;
    else {
      notes.push(note);
      state.activeMemory = notes.length - 1;
    }
  }
  writeStorage('workbench-workspaces-v1', workspaceProfiles);
  updateWorkspaceSelect();
  persist();
  closePanel();
  render();
}

function downloadExample(index) {
  const item = outputExamples()[index];
  const url = URL.createObjectURL(new Blob([item.body], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = item.file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function blankWorkspaceView() {
  if (concept === 1) return boardView();
  return bar() + '<div class="content operator"><h1>Editorial studio</h1><div class="card operator-card"><p>Start a task to plan the first deliverable for this workspace.</p><button class="btn" onclick="openPanel(\'new\')">＋ Add task</button></div></div>';
}

function modulesPanel() {
  return `<h2>Workspace modules</h2><p>Import a dashboard preset to choose the starting view and visible sections for this workspace.</p>
    <form onsubmit="importModule(event)"><label for="module-preset">Preset JSON</label><textarea id="module-preset" name="preset" required spellcheck="false" placeholder='{"name":"Studio review","startView":"command","sections":["review","outputs"]}'></textarea>
    <button class="btn primary campaign-save">Apply preset</button></form>
    ${state.moduleName ? `<div class="card"><h3>Applied preset</h3><p>${escapeHTML(state.moduleName)}</p></div>` : ''}`;
}

function importModule(event) {
  event.preventDefault();
  let module;
  try { module = JSON.parse(new FormData(event.currentTarget).get('preset')); }
  catch { return notify('Enter valid preset JSON.'); }
  const views = ['command', 'canvas', 'editorial'];
  if (typeof module?.name !== 'string' || !module.name.trim() ||
      !views.includes(module.startView) || !Array.isArray(module.sections) ||
      !module.sections.every(section => defaultSections.includes(section))) {
    return notify('Use a name, a startView, and known command center sections.');
  }
  const profile = workspaceProfiles[workspace] ||= { title: names[workspace] };
  profile.start = views.indexOf(module.startView);
  profile.sections = [...new Set(module.sections)];
  state.moduleName = module.name.trim();
  writeStorage('workbench-workspaces-v1', workspaceProfiles);
  persist();
  concept = profile.start;
  switchSurface('');
}

function creatorBar() {
  return `<div class="pagebar creator-bar"><div class="actions"><button class="btn small" id="sidebar-toggle" aria-expanded="${!sidebarHidden}" onclick="toggleCreatorSidebar()">${sidebarHidden ? '☰ Show sidebar' : '☰ Hide sidebar'}</button><span class="crumb">${escapeHTML(names[workspace])}</span></div></div>`;
}

function toggleCreatorSidebar() {
  sidebarHidden = !sidebarHidden;
  render();
  document.getElementById('sidebar-toggle').focus();
}

function toggleCanvasChat() {
  canvasChatOpen = !canvasChatOpen;
  render();
  document.getElementById('canvas-chat-toggle')?.focus();
}

function creatorCanvasView(boards, board) {
  return board ? `<div class="creator-project creator-project-active">${boardContents(board)}</div>` :
    creatorBar() + `<div class="creator-project"><section class="creator-empty">
      <span class="creator-mark" aria-hidden="true">✳</span><h1>Start a creative project</h1>
      <p>Lay out a campaign or begin with an empty canvas.</p>
      <div class="actions"><button class="btn primary" onclick="openPanel('canvas-campaign-starter')">Start a campaign</button><button class="btn" onclick="openPanel('workspace-board')">Blank canvas</button></div>
    </section></div>`;
}

function renderCreatorProjectList() {
  const list = document.getElementById('creator-project-list');
  if (!list || !isArtistWorkspace()) return;
  list.innerHTML = `<div class="creator-project-list">
    <button class="nav" onclick="openPanel('canvas-campaign-starter')">＋ Campaign</button>
    <button class="nav" onclick="openPanel('workspace-board')">＋ Blank canvas</button>
    ${boardList().map((board, index) => `<button class="nav ${index === state.activeBoard ? 'active' : ''}" onclick="chooseBoard(${index});switchSurface('boards')">${escapeHTML(board.title)}</button>`).join('')}
  </div>`;
}
