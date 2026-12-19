const capabilityOptions = ['Text', 'Image input', 'Image generation', 'Audio input', 'Voice output', 'Video input', 'Video generation'];
const campaignStages = ['Brief', 'Concept', 'Assets', 'Deliverables'];

function campaignPlan() {
  if (!state.campaign && !usesSamples()) {
    state.campaign = {
      title: 'Untitled campaign', goal: 'Add a campaign goal', active: 0,
      concepts: [{ title: 'First direction', assets: [], output: '', models: {} }],
      assets: [],
    };
  }
  if (!state.campaign) {
    const artist = isArtistWorkspace();
    state.campaign = {
      title: artist ? 'First study' : 'Workshop launch',
      goal: artist ? 'Share how the artwork took shape.' : 'Introduce the workshop to independent business owners.',
      active: 0,
      concepts: [
        { title: artist ? 'From sketch to finished piece' : 'Start with a practical problem', assets: [0, 1], output: artist ? 'Process post' : 'Launch post', models: {} },
        { title: artist ? 'Reveal the piece first' : 'Show a day at the workshop', assets: [0, 2], output: artist ? 'Artwork reveal' : 'Behind-the-scenes post', models: {} },
      ],
      assets: [
        { title: artist ? 'Reference palette' : 'Visual direction', category: 'Mood board', note: 'Muted green, warm paper, and a restrained type palette.' },
        { title: artist ? 'Sketch sequence' : 'Workshop title treatment', category: 'Design', note: 'Use for the first direction.' },
        { title: artist ? 'Studio voice notes' : 'Founder interview outline', category: 'Talent & contributors', note: 'Source material for the alternate direction.' },
      ],
    };
  }
  return state.campaign;
}

function showCampaign() {
  campaignOpen = true;
  concept = 1;
  surface = '';
  closePanel();
  render();
}

function campaignView() {
  const plan = campaignPlan();
  const direction = plan.concepts[plan.active];
  const outputs = ['Text', 'Image generation', 'Voice output', 'Video generation'];
  const option = (label, index) => `<option value="${index}">${escapeHTML(label)}</option>`;
  const linked = direction.assets.map(index => {
    const asset = plan.assets[index];
    return `<li><span>${escapeHTML(asset.title)}</span><small>${escapeHTML(asset.category)}</small></li>`;
  }).join('');
  const categories = [...new Set(plan.assets.map(asset => asset.category))];
  return bar() + `<section class="content campaign-flow">
    <div class="heading"><div><span class="label">Campaign planner</span><h1>${escapeHTML(plan.title)}</h1><p>${escapeHTML(plan.goal)}</p></div>
    <button class="btn" onclick="openPanel('campaign-brief')">Edit brief</button></div>
    <div class="campaign-controls"><label for="campaign-concept">Active direction</label>
      <select id="campaign-concept" onchange="selectDirection(this.value)">${plan.concepts.map((item, index) => option(item.title, index)).join('')}</select>
      <button class="btn primary" onclick="openPanel('campaign-direction')">＋ Add direction</button>
    </div>
    <div class="campaign-graph" aria-label="Campaign flow">
      ${campaignStages.map((stage, index) => {
        const contents = [
          `<p>${escapeHTML(plan.goal)}</p>`,
          `<h3>${escapeHTML(direction.title)}</h3><button class="text-btn" onclick="openPanel('campaign-direction-edit')">Edit direction</button>`,
          linked ? `<ul>${linked}</ul>` : '<p>Choose assets below.</p>',
          `<h3>${escapeHTML(direction.output || 'Add a deliverable')}</h3><p>${escapeHTML(Object.keys(direction.models).join(' · '))}</p>`,
        ];
        return `<article class="card"><span class="label">${stage}</span>${contents[index]}</article>`;
      }).join('')}
    </div>
    <div class="section-title"><h2>Campaign assets</h2><button class="btn small" onclick="openPanel('campaign-asset')">＋ Add asset</button></div>
    <div class="campaign-library">
      ${categories.map(category => `<section class="card"><h3>${escapeHTML(category)}</h3>
        ${plan.assets.map((asset, index) => asset.category === category ? `<div class="campaign-asset">
          <label><input type="checkbox" ${direction.assets.includes(index) ? 'checked' : ''} onchange="linkCampaignAsset(${index}, this.checked)"> ${escapeHTML(asset.title)}</label>
          ${asset.note ? `<p>${escapeHTML(asset.note)}</p>` : ''}
          ${asset.url && asset.media ? `<button class="text-btn" onclick="openPanel('campaign-preview:${index}')">Preview</button>` : ''}
          ${asset.url ? `<a href="${escapeHTML(asset.url)}" target="_blank" rel="noopener noreferrer">Open asset ↗</a>` : ''}
        </div>` : '').join('')}
      </section>`).join('')}
    </div>
    <div class="section-title"><h2>Model assignments</h2><button class="btn small" onclick="openPanel('settings')">Manage model profiles</button></div>
    <div class="campaign-models card">${outputs.map(output => `<label>${output}
      <select onchange="assignCampaignModel('${output}', this.value)"><option value="">Unassigned</option>
      ${(state.models || []).map((model, index) => model.capabilities.includes(output) ? option(model.provider + ' / ' + model.name, index) : '').join('')}</select>
      </label>`).join('')}</div>
  </section>`;
}

function selectDirection(index) {
  const plan = campaignPlan();
  if (!plan.concepts[index]) return;
  plan.active = Number(index);
  persist();
  render();
}

function linkCampaignAsset(index, linked) {
  const plan = campaignPlan();
  const direction = plan.concepts[plan.active];
  const assets = new Set(direction.assets);
  if (linked) assets.add(index);
  else assets.delete(index);
  direction.assets = [...assets];
  persist();
  render();
}

function assignCampaignModel(output, model) {
  const plan = campaignPlan();
  const assignments = plan.concepts[plan.active].models;
  if (model === '') delete assignments[output];
  else if (state.models?.[model]?.capabilities.includes(output)) assignments[output] = Number(model);
  persist();
  render();
}

function restoreCampaignControls() {
  const plan = campaignPlan();
  document.getElementById('campaign-concept').value = plan.active;
  const selections = document.querySelectorAll('.campaign-models select');
  ['Text', 'Image generation', 'Voice output', 'Video generation'].forEach((output, index) => {
    selections[index].value = plan.concepts[plan.active].models[output] ?? '';
  });
}

function campaignPanel(type) {
  const plan = campaignPlan();
  const direction = plan.concepts[plan.active];
  if (type.startsWith('campaign-preview:')) {
    const asset = plan.assets[Number(type.split(':')[1])];
    if (!asset?.url) return '';
    const source = escapeHTML(asset.url);
    const title = escapeHTML(asset.title);
    const media = {
      image: `<img src="${source}" alt="${title}" referrerpolicy="no-referrer">`,
      audio: `<audio src="${source}" controls preload="none"></audio>`,
      video: `<video src="${source}" controls preload="none"></video>`,
    };
    return `<h2>${title}</h2><div class="campaign-preview">${media[asset.media] || ''}</div><p>${escapeHTML(asset.note)}</p>`;
  }
  const edit = type === 'campaign-direction-edit';
  const fields = {
    'campaign-brief': `<label for="campaign-title">Campaign name</label><input id="campaign-title" name="title" required value="${escapeHTML(plan.title)}">
      <label for="campaign-goal">Goal</label><textarea id="campaign-goal" name="goal" required>${escapeHTML(plan.goal)}</textarea>`,
    'campaign-direction': `<label for="direction-title">Direction</label><input id="direction-title" name="title" required value="${edit ? escapeHTML(direction.title) : ''}">
      <label for="direction-output">Deliverable</label><input id="direction-output" name="output" placeholder="For example, a 30-second campaign video" value="${edit ? escapeHTML(direction.output) : ''}">`,
    'campaign-asset': `<label for="asset-title">Asset name</label><input id="asset-title" name="title" required>
      <label for="asset-category">Category</label><input id="asset-category" name="category" required list="asset-categories" placeholder="Choose or type a category">
      <datalist id="asset-categories">${['Mood board', 'Design', 'Talent & contributors', 'Photography', 'Audio', 'Video', 'Copy', 'References'].map(name => `<option value="${name}"></option>`).join('')}</datalist>
      <label for="asset-url">Asset link</label><input id="asset-url" type="url" name="url" placeholder="https://">
      <label for="asset-media">Preview type</label><select id="asset-media" name="media"><option value="">Link only</option><option value="image">Image</option><option value="audio">Audio</option><option value="video">Video</option></select>
      <label for="asset-note">Notes</label><textarea id="asset-note" name="note"></textarea>`,
  };
  const titles = { 'campaign-brief': 'Edit campaign brief', 'campaign-direction': 'Add a concept direction', 'campaign-direction-edit': 'Edit concept direction', 'campaign-asset': 'Add a campaign asset' };
  return `<h2>${titles[type]}</h2><form onsubmit="saveCampaignPanel(event, '${type}')">${fields[edit ? 'campaign-direction' : type]}<button class="btn primary campaign-save" type="submit">Save</button></form>`;
}

function saveCampaignPanel(event, type) {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  const value = key => String(fields.get(key) || '').trim();
  const plan = campaignPlan();
  if (!value('title')) return notify('Enter a name before saving.');
  if (type === 'campaign-brief') {
    if (!value('goal')) return notify('Enter a goal before saving.');
    plan.title = value('title');
    plan.goal = value('goal');
  } else if (type === 'campaign-direction-edit') {
    Object.assign(plan.concepts[plan.active], { title: value('title'), output: value('output') });
  } else if (type === 'campaign-direction') {
    plan.concepts.push({ title: value('title'), output: value('output'), assets: [], models: {} });
    plan.active = plan.concepts.length - 1;
  } else {
    const url = value('url');
    if (url && !/^https?:\/\//i.test(url)) return notify('Use an HTTP or HTTPS asset link.');
    if (!value('category')) return notify('Enter an asset category.');
    plan.concepts[plan.active].assets.push(plan.assets.length);
    plan.assets.push({ title: value('title'), category: value('category'), note: value('note'), media: value('media'), url });
  }
  persist();
  showCampaign();
}

function modelPanel() {
  const profiles = (state.models || []).map(model => row(escapeHTML(model.provider + ' / ' + model.name), escapeHTML(model.capabilities.join(', ')))).join('');
  return `<h2>Model profiles</h2><p>Save a model ID and its capabilities for campaign planning. Profiles are local and connections are pending.</p>
    ${profiles ? `<div class="card">${profiles}</div>` : ''}
    <form onsubmit="saveModelProfile(event)">
      <label for="model-provider">Provider</label><select required name="provider" id="model-provider"><option>OpenAI</option><option>Anthropic</option><option>Google</option></select>
      <label for="model-name">Model ID</label><input required name="name" id="model-name">
      <fieldset class="model-capabilities"><legend>Capabilities</legend>
      ${capabilityOptions.map(capability => `<label><input name="capabilities" type="checkbox" value="${capability}"> ${capability}</label>`).join('')}</fieldset>
      <button class="btn primary" type="submit">Save model profile</button>
    </form>`;
}

function saveModelProfile(event) {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  const provider = fields.get('provider');
  const name = String(fields.get('name') || '').trim();
  const capabilities = fields.getAll('capabilities').filter(value => capabilityOptions.includes(value));
  if (!name || !capabilities.length) return notify('Enter a model ID and select at least one capability.');
  state.models ||= [];
  if (state.models.some(model => model.name === name && model.provider === provider)) return notify('This model profile is already saved.');
  state.models.push({ provider, name, capabilities });
  persist();
  if (campaignOpen) render();
  openPanel('settings');
}
