'use strict';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', ico: '\u{1F4CA}' },
  { id: 'requirements', label: 'Requirements', ico: '\u{1F4D1}' },
  { id: 'defects', label: 'Defect Management', ico: '\u{1F6A7}' },
  { id: 'reports', label: 'Test Reports', ico: '\u{1F4C8}' },
  { id: 'estimation', label: 'Test Estimation', ico: '\u23F3}' }
];

const PAGES = {
  'dashboard': 'Dashboard',
  'requirements': 'Requirements',
  'defects': 'Defect Management',
  'reports': 'Test Reports',
  'estimation': 'Test Estimation'
};

const AppState = {
  page: 'dashboard',
  reqId: null,
  reqCache: null,
  stats: null,
  defects: null,
  requirements: null
};

/* ------------------------- Navigation ------------------------- */
function renderNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = `
    <div class="nav-label">Main</div>
    ${NAV_ITEMS.map((it) => `
      <button class="nav-item ${it.id === AppState.page ? 'active' : ''}" data-page="${it.id}">
        <span class="ico">${it.ico}</span> ${it.label}
      </button>
    `).join('')}
  `;
  nav.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.page));
  });
}

function navigate(page, opts = {}) {
  AppState.page = page;
  AppState.reqId = opts.reqId || null;
  if (opts.reqId) AppState.reqCache = null;
  document.getElementById('sidebar').classList.remove('open');
  renderNav();
  document.getElementById('page-title').textContent = PAGES[page] || 'STLC Manager';
  document.getElementById('breadcrumb').textContent = page === 'dashboard' ? 'Overview' : (opts.reqId ? `Requirement #${opts.reqId}` : '');
  const content = document.getElementById('content');
  content.innerHTML = UI.loading();
  const render = ROUTES[page];
  render(content, opts);
  window.scrollTo(0, 0);
}const ROUTES = {
  dashboard: renderDashboard,
  requirements: renderRequirements,
  defects: renderDefects,
  reports: renderReports,
  estimation: renderEstimation
};

/* ------------------------- Dashboard ------------------------- */
async function renderDashboard(content, opts) {
  const [stats, requirements] = await Promise.all([API.stats(), API.listRequirements()]);
  AppState.stats = stats;
  AppState.requirements = requirements;

  content.innerHTML = `
    <div class="stat-grid">
      ${statCard(stats.requirements, 'Requirements', '&#128221;')}
      ${statCard(stats.testCases, 'Test Cases', '&#9989;')}
      ${statCard(stats.positive, 'Positive Cases', '&#10004;', 'green')}
      ${statCard(stats.negative, 'Negative Cases', '&#10008;', 'red')}
      ${statCard(stats.defects, 'Total Defects', '&#128737;')}
      ${statCard(stats.openDefects, 'Open Defects', '&#9888;', 'yellow')}
    </div>

    <div class="grid-2-1">
      <div class="card">
        <div class="card-header">
          <div><h2>Test Execution Overview</h2><div class="sub">Pass rate across all executed test cases</div></div>
        </div>
        <div class="card-pad">
          <div style="display:flex;gap:30px;align-items:center;flex-wrap:wrap">
            <div style="position:relative;width:150px;height:150px">
              ${donut(stats.executionRate)}
              <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
                <span style="font-size:28px;font-weight:800">${stats.executionRate}%</span>
                <span style="font-size:11px;color:var(--text-2)">Executed</span>
              </div>
            </div>
            <div style="flex:1;min-width:220px">
              ${statusLegend()}
              <div style="display:flex;flex-direction:column;gap:10px;margin-top:6px">
                ${statusBar('Passed', stats.statusCounts.Passed || 0, stats.testCases, 'p-green')}
                ${statusBar('Failed', stats.statusCounts.Failed || 0, stats.testCases, 'p-red')}
                ${statusBar('Blocked', stats.statusCounts.Blocked || 0, stats.testCases, 'p-yellow')}
                ${statusBar('Not Executed', stats.statusCounts['Not Executed'] || 0, stats.testCases, '')}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h2>Defect Snapshot</h2></div>
        <div class="card-pad">
          <div style="display:flex;flex-direction:column;gap:10px">
            ${defectBar('Open', stats.defectStatusCounts.Open || 0, 'yellow')}
            ${defectBar('In Progress', stats.defectStatusCounts['In Progress'] || 0, 'blue')}
            ${defectBar('Fixed', stats.defectStatusCounts.Fixed || 0, 'purple')}
            ${defectBar('Verified', stats.defectStatusCounts.Verified || 0, 'cyan')}
            ${defectBar('Closed', stats.defectStatusCounts.Closed || 0, 'green')}
            ${defectBar('Rejected', stats.defectStatusCounts.Rejected || 0, 'gray')}
          </div>
          <button class="btn btn-outline btn-sm" style="margin-top:14px;width:100%" onclick="navigate('defects')">Open Defect Management</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div><h2>Requirements & Generated Artifacts</h2><div class="sub">Click a requirement to explore its plan, scenarios, cases, estimation and defects</div></div>
        <button class="btn btn-primary btn-sm" onclick="navigate('requirements')">View All</button>
      </div>
      <div class="card-pad">
        ${requirements.length === 0
          ? UI.empty('No requirements yet', 'Create your first requirement from a User Story, BRD, PRD or System Specification to auto-generate the full test lifecycle.')
          : `<div class="grid-3">${requirements.slice(0, 6).map(reqCard).join('')}</div>`}
      </div>
    </div>
  `;
}

function statCard(value, label, ico, color = '') {
  const colors = { green: 'var(--success)', red: 'var(--danger)', yellow: 'var(--warning)' };
  return `
    <div class="stat-card">
      <span class="stat-icon">${ico}</span>
      <div class="stat-label">${label}</div>
      <div class="stat-value" style="${colors[color] ? `color:${colors[color]}` : ''}">${value}</div>
    </div>
  `;
}

function donut(percent) {
  const r = 60;
  const c = 2 * Math.PI * r;
  const off = c - (c * percent) / 100;
  return `
    <svg width="150" height="150" viewBox="0 0 150 150">
      <circle cx="75" cy="75" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="14"/>
      <circle cx="75" cy="75" r="${r}" fill="none" stroke="url(#grad1)" stroke-width="14"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"
        transform="rotate(-90 75 75)"/>
      <defs>
        <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
    </svg>`;
}

function statusLegend() {
  return `<div class="legend">
    <span><span class="dot" style="background:var(--success)"></span>Passed</span>
    <span><span class="dot" style="background:var(--danger)"></span>Failed</span>
    <span><span class="dot" style="background:var(--warning)"></span>Blocked</span>
    <span><span class="dot" style="background:var(--text-3)"></span>Not Executed</span>
  </div>`;
}

function statusBar(label, count, total, cls) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return `
    <div style="display:flex;align-items:center;gap:10px">
      <span style="width:90px;font-size:12px;color:var(--text-2);font-weight:600">${label}</span>
      <div style="flex:1">${UI.progress(pct, cls)}</div>
      <span style="width:60px;font-size:12px;font-weight:700;text-align:right">${count} <span style="color:var(--text-3);font-weight:500">(${pct}%)</span></span>
    </div>`;
}

function defectBar(label, count, color) {
  const clsMap = { yellow: 'p-yellow', blue: 'p-blue', purple: 'p-purple', cyan: 'p-cyan', green: 'p-green', gray: '' };
  const stats = AppState.stats;
  const total = stats ? stats.defects : 0;
  const pct = total ? Math.round((count / total) * 100) : 0;
  return `
    <div style="display:flex;align-items:center;gap:10px">
      <span style="width:100px;font-size:12px;color:var(--text-2);font-weight:600">${label}</span>
      <div style="flex:1">${UI.progress(pct, clsMap[color] || '')}</div>
      <span style="width:40px;font-size:12px;font-weight:700;text-align:right">${count}</span>
    </div>`;
}

function reqCard(r) {
  const typeBadge = UI.badge(r.type);
  return `
    <div class="req-card" onclick="openRequirement(${r.id})">
      <div class="title">${UI.esc(r.title)}</div>
      <div>${typeBadge}</div>
      <div class="meta">
        <span>&#129466; ${r.scenarioCount} scenarios</span>
        <span>&#9989; ${r.testCaseCount} cases</span>
        <span>&#128737; ${r.defects} defects</span>
      </div>
      <div class="meta">
        <span>Executed: <b>${r.executed}/${r.testCaseCount}</b></span>
      </div>
      <div style="margin-top:8px">${UI.progress(r.testCaseCount ? Math.round((r.executed / r.testCaseCount) * 100) : 0, 'p-green')}</div>
    </div>`;
}

function openRequirement(id) {
  navigate('requirements', { reqId: id });
}

/* ------------------------- Requirements ------------------------- */
async function renderRequirements(content, opts) {
  if (opts.reqId) {
    return renderRequirementDetail(content, opts.reqId, opts.tab);
  }

  const requirements = await API.listRequirements();
  AppState.requirements = requirements;
  content.innerHTML = `
    <div class="gen-banner">
      <div class="ico">&#129302;</div>
      <div style="flex:1">
        <h3>Intelligent Test Artifact Generation</h3>
        <p>Paste a User Story, BRD, PRD or System Specification and the system automatically generates the Test Plan, Test Scenarios and positive &amp; negative Test Cases, plus estimation.</p>
      </div>
      <button class="btn btn-primary" onclick="navigate('requirements', {new:1})">+ Generate from Document</button>
    </div>

    <div class="card">
      <div class="card-header">
        <div><h2>All Requirements</h2><div class="sub">${requirements.length} document(s) processed</div></div>
      </div>
      <div class="card-pad">
        ${requirements.length === 0
          ? UI.empty('No requirements yet', 'Click "Generate from Document" to begin the testing lifecycle.')
          : `<div class="grid-3">${requirements.map(reqCard).join('')}</div>`}
      </div>
    </div>
  `;

  if (opts.new) renderNewRequirement(content, requirements.length === 0);
}

function renderNewRequirement(content, firstTime) {
  document.getElementById('page-title').textContent = 'New Requirement';
  document.getElementById('breadcrumb').textContent = 'Input document to generate test artifacts';

  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div><h2>Input Requirement Document</h2><div class="sub">Select the document type and paste the content below</div></div>
      </div>
      <div class="card-pad">
        <div class="field">
          <label>Document Title</label>
          <input class="input" id="reqTitle" placeholder="e.g., E-Commerce Platform - Order Management Module">
        </div>
        <div class="field">
          <label>Document Type</label>
          <div class="radio-group">
            <label class="radio-pill"><input type="radio" name="reqType" value="User Story" checked><span>User Story</span></label>
            <label class="radio-pill"><input type="radio" name="reqType" value="BRD"><span>BRD</span></label>
            <label class="radio-pill"><input type="radio" name="reqType" value="PRD"><span>PRD</span></label>
            <label class="radio-pill"><input type="radio" name="reqType" value="System Specification"><span>System Specification</span></label>
          </div>
        </div>
        <div class="field">
          <label>Document Content</label>
          <textarea class="input code" id="reqContent" rows="14" placeholder="Paste the User Story, BRD, PRD or System Specification here...

Tip: Include requirement statements such as 'The system shall...', 'User should be able to...' for the best test generation."></textarea>
          <div class="hint">The generator extracts testable statements and creates a Test Plan, grouped Test Scenarios, and both positive and negative Test Cases.</div>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <button class="btn btn-primary btn-lg" id="btnGenerate">&#129302; Generate Test Artifacts</button>
          <span id="genStatus" style="font-size:12px;color:var(--text-3)"></span>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btnGenerate').addEventListener('click', async () => {
    const title = document.getElementById('reqTitle').value.trim();
    const contentText = document.getElementById('reqContent').value.trim();
    const type = document.querySelector('input[name="reqType"]:checked').value;
    if (!title) return UI.toast('Please provide a document title', 'error');
    if (!contentText) return UI.toast('Please paste the document content', 'error');

    const btn = document.getElementById('btnGenerate');
    btn.disabled = true;
    const status = document.getElementById('genStatus');
    status.textContent = 'Generating Test Plan, Scenarios, Cases & estimation...';

    try {
      const res = await API.createRequirement({ title, type, content: contentText });
      UI.toast(`Generated ${res.testCases.length} test cases, ${res.scenarios.length} scenarios & test plan`, 'success');
      navigate('requirements', { reqId: res.requirement.id });
    } catch (e) {
      UI.toast(e.message, 'error');
      status.textContent = '';
      btn.disabled = false;
    }
  });
}

/* ------------------------- Requirement Detail ------------------------- */
async function renderRequirementDetail(content, id, initialTab) {
  const data = await API.getRequirement(id);
  AppState.reqId = id;
  AppState.reqCache = data;
  AppState.defects = data.defects;
  document.getElementById('page-title').textContent = data.requirement.title;
  document.getElementById('breadcrumb').textContent = `Requirement #${id} - ${data.requirement.type}`;

  const activeTab = initialTab || 'overview';
  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'plan', label: 'Test Plan' },
    { id: 'scenarios', label: 'Test Scenarios' },
    { id: 'cases', label: 'Test Cases' },
    { id: 'estimation', label: 'Estimation' },
    { id: 'reqdefects', label: `Defects (${data.defects.length})` }
  ];

  content.innerHTML = `
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:12px">
      <button class="btn btn-sm" onclick="navigate('requirements')">&#8592; Back to list</button>
      <button class="btn btn-danger btn-sm" id="delReq">&#128465; Delete</button>
    </div>
    <div class="tabs">
      ${tabs.map((t) => `<button class="tab ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
    </div>
    <div class="tab-panel ${activeTab === 'overview' ? 'active' : ''}" id="tab-overview">${tabOverview(data)}</div>
    <div class="tab-panel ${activeTab === 'plan' ? 'active' : ''}" id="tab-plan">${tabPlan(data)}</div>
    <div class="tab-panel ${activeTab === 'scenarios' ? 'active' : ''}" id="tab-scenarios">${tabScenarios(data)}</div>
    <div class="tab-panel ${activeTab === 'cases' ? 'active' : ''}" id="tab-cases">${tabCases(data)}</div>
    <div class="tab-panel ${activeTab === 'estimation' ? 'active' : ''}" id="tab-estimation">${tabEstimation(data)}</div>
    <div class="tab-panel ${activeTab === 'reqdefects' ? 'active' : ''}" id="tab-reqdefects">${tabReqDefects(data)}</div>
  `;

  content.querySelectorAll('.tab').forEach((t) => {
    t.addEventListener('click', () => {
      content.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
      content.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      content.querySelector(`#tab-${t.dataset.tab}`).classList.add('active');
    });
  });

  document.getElementById('delReq').addEventListener('click', () => {
    UI.confirmDialog('Delete Requirement', `This will permanently delete '${data.requirement.title}' and all its generated plans, scenarios, test cases and linked defects.`, async () => {
      await API.deleteRequirement(id);
      UI.toast('Requirement deleted', 'success');
      navigate('requirements');
    });
  });

  const printBtn = document.getElementById('printPlan');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      const w = window.open('', '_blank', 'width=900,height=700');
      w.document.write(`<html><head><title>${UI.esc(data.testPlan.title)}</title><style>body{font-family:Arial,Helvetica,sans-serif;padding:30px;color:#111}h1{color:#4f46e5}h2{font-size:14px;text-transform:uppercase;letter-spacing:.05em;color:#444;border-bottom:2px solid #e2e8f0;padding-bottom:4px;margin-top:24px}ul{margin:6px 0 0 18px;line-height:1.7}table{border-collapse:collapse;width:100%;margin-top:8px}td,th{border:1px solid #e2e8f0;padding:8px;text-align:left;font-size:13px}</style></head><body>`);
      w.document.write(`<h1>${UI.esc(data.testPlan.title)}</h1><p>${UI.esc(data.testPlan.overview)}</p>`);
      [['Test Objectives', data.testPlan.objectives], ['In Scope', data.testPlan.scope], ['Out of Scope', data.testPlan.outOfScope], ['Test Strategy', data.testPlan.strategy], ['Entry Criteria', data.testPlan.entryCriteria], ['Exit Criteria', data.testPlan.exitCriteria], ['Environment', data.testPlan.environment], ['Deliverables', data.testPlan.deliverables]].forEach(([t, items]) => {
        w.document.write(`<h2>${t}</h2><ul>${items.map((i) => `<li>${UI.esc(i)}</li>`).join('')}</ul>`);
      });
      w.document.write(`<h2>Roles & Responsibilities</h2><table><tr><th>Role</th><th>Responsibility</th></tr>${data.testPlan.roles.map((r) => `<tr><td><b>${UI.esc(r.role)}</b></td><td>${UI.esc(r.responsibility)}</td></tr>`).join('')}</table>`);
      w.document.write(`<h2>Risks & Mitigations</h2><table><tr><th>Risk</th><th>Mitigation</th></tr>${data.testPlan.risks.map((r) => `<tr><td>${UI.esc(r.risk)}</td><td>${UI.esc(r.mitigation)}</td></tr>`).join('')}</table>`);
      w.document.write(`<h2>Estimation</h2><p>Estimated test cases: ${data.testPlan.estimatedCases} &middot; Total effort: ${data.estimation.totalEffortHr} hours &middot; Duration: ${data.estimation.durationDays} days</p></body></html>`);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 300);
    });
  }

  initCasesPanel(data);
}

function tabOverview(data) {
  const { requirement, testPlan, scenarios, testCases, defects, estimation } = data;
  const executed = testCases.filter((c) => c.status !== 'Not Executed').length;
  const passed = testCases.filter((c) => c.status === 'Passed').length;
  return `
    <div class="stat-grid">
      ${statCard(testCases.length, 'Test Cases', '&#9989;')}
      ${statCard(scenarios.length, 'Scenarios', '&#129466;')}
      ${statCard(passed, 'Passed', '&#10004;', 'green')}
      ${statCard(defects.length, 'Defects', '&#128737;')}
      ${statCard(estimation.totalEffortHr, 'Est. Effort (hrs)', '&#9203;')}
      ${statCard(estimation.durationDays, 'Est. Duration (days)', '&#128197;')}
    </div>
    <div class="card">
      <div class="card-header"><h2>Requirement Overview</h2></div>
      <div class="card-pad">
        <div class="kv">
          <div class="k">Title</div><div><b>${UI.esc(requirement.title)}</b></div>
          <div class="k">Document Type</div><div>${UI.badge(requirement.type)}</div>
          <div class="k">Created</div><div>${fmtDate(requirement.createdAt)}</div>
          <div class="k">Execution</div><div>${UI.progress(testCases.length ? Math.round((executed / testCases.length) * 100) : 0, 'p-green')} <span style="font-size:12px;color:var(--text-2)">${executed}/${testCases.length} executed</span></div>
        </div>
        <hr class="divider">
        <div class="section-title">Document Content</div>
        <div style="white-space:pre-wrap;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:14px;font-size:12.5px;color:var(--text-2);max-height:320px;overflow:auto">${UI.esc(requirement.content)}</div>
        ${testPlan ? `
          <div class="section-title">Generated Test Plan</div>
          <p style="font-size:13px;color:var(--text-2)">${UI.esc(testPlan.overview)}</p>
          <div style="margin-top:12px">${testPlan.scope.map((s) => `<span class="badge badge-indigo" style="margin:2px">${UI.esc(s)}</span>`).join('')}</div>
        ` : ''}
      </div>
    </div>
  `;
}

function tabPlan(data) {
  const plan = data.testPlan;
  if (!plan) return UI.empty('No test plan generated');
  const sections = [
    { t: 'Test Objectives', items: plan.objectives },
    { t: 'In Scope', items: plan.scope },
    { t: 'Out of Scope', items: plan.outOfScope },
    { t: 'Test Strategy', items: plan.strategy },
    { t: 'Entry Criteria', items: plan.entryCriteria },
    { t: 'Exit Criteria', items: plan.exitCriteria },
    { t: 'Environment', items: plan.environment },
    { t: 'Deliverables', items: plan.deliverables }
  ];
  return `
    <div class="card">
      <div class="card-header">
        <div><h2>${UI.esc(plan.title)}</h2><div class="sub">${UI.badge(plan.requirementType)} &middot; Estimated ${plan.estimatedCases} test cases</div></div>
        <button class="btn btn-outline btn-sm" id="printPlan">&#128424; Print / Export</button>
      </div>
      <div class="card-pad">
        <div class="section-title">Overview</div>
        <p style="font-size:13px;color:var(--text-2)">${UI.esc(plan.overview)}</p>
        ${sections.map((s) => `
          <div class="section-title">${UI.esc(s.t)}</div>
          <ul class="list-plain">
            ${s.items.map((it) => `<li><span class="num">&#10003;</span><span>${UI.esc(it)}</span></li>`).join('')}
          </ul>
        `).join('')}
        <div class="section-title">Roles & Responsibilities</div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Role</th><th>Responsibility</th></tr></thead>
            <tbody>${plan.roles.map((r) => `<tr><td><b>${UI.esc(r.role)}</b></td><td>${UI.esc(r.responsibility)}</td></tr>`).join('')}</tbody>
          </table>
        </div>
        <div class="section-title">Risks & Mitigations</div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Risk</th><th>Mitigation</th></tr></thead>
            <tbody>${plan.risks.map((r) => `<tr><td>${UI.esc(r.risk)}</td><td>${UI.esc(r.mitigation)}</td></tr>`).join('')}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function tabScenarios(data) {
  const { scenarios, testCases } = data;
  if (!scenarios.length) return UI.empty('No scenarios generated');
  return `
    <div class="card">
      <div class="card-header"><div><h2>Test Scenarios</h2><div class="sub">${scenarios.length} scenarios derived from extracted requirements</div></div></div>
      <div class="card-pad" style="display:flex;flex-direction:column;gap:14px">
        ${scenarios.map((sc) => {
          const cases = testCases.filter((c) => c.scenarioId === sc.id);
          const passed = cases.filter((c) => c.status === 'Passed').length;
          const failed = cases.filter((c) => c.status === 'Failed').length;
          const executed = cases.filter((c) => c.status !== 'Not Executed').length;
          return `
          <div class="collapse card ${executed === cases.length ? 'open' : ''}" style="box-shadow:none">
            <div class="collapse-head">
              <span class="arrow" style="color:var(--text-3)">&#9654;</span>
              <div style="flex:1">
                <b>SC-${String(sc.id).padStart(3, '0')} &middot; ${UI.esc(sc.title)}</b>
                <div style="font-size:12px;color:var(--text-2)">${UI.esc(sc.description)}</div>
              </div>
              <span class="badge badge-indigo">${cases.length} cases</span>
              ${UI.badge(sc.priority)}
            </div>
            <div class="collapse-body">
              <div style="display:flex;gap:14px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
                <span style="font-size:12px;color:var(--text-2)">${passed} passed &middot; ${failed} failed &middot; ${executed} executed</span>
                <div style="flex:1;min-width:120px">${UI.progress(cases.length ? Math.round((executed / cases.length) * 100) : 0, 'p-green')}</div>
              </div>
              <div style="font-size:12px;font-weight:700;color:var(--text-2);margin-bottom:6px">Related requirement statements:</div>
              <ul style="font-size:12.5px;color:var(--text-2);padding-left:18px;margin-bottom:10px">
                ${cases.filter((c, i, arr) => arr.findIndex((x) => x.requirementText === c.requirementText) === i)
                  .map((c) => `<li>${UI.esc(c.requirementText)}</li>`).join('')}
              </ul>
              <button class="btn btn-outline btn-sm" onclick="switchTab('cases')">Open related test cases &#8594;</button>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

function tabCases(data) {
  const { testCases } = data;
  const total = testCases.length;
  return `
    <div class="card">
      <div class="card-header">
        <div><h2>Test Cases</h2><div class="sub">${total} cases &middot; click a row to view and execute</div></div>
      </div>
      <div class="card-pad">
        <div class="filter-bar">
          <input class="input" id="caseSearch" placeholder="Search cases..." style="max-width:240px">
          <select class="input" id="caseTypeFilter" style="max-width:160px">
            <option value="">All Types</option><option value="Positive">Positive</option><option value="Negative">Negative</option>
          </select>
          <select class="input" id="caseStatusFilter" style="max-width:180px">
            <option value="">All Statuses</option>
            <option>Not Executed</option><option>Passed</option><option>Failed</option><option>Blocked</option>
          </select>
          <button class="btn btn-primary btn-sm" onclick="executeAll('Passed')">&#10004; Mark all passed</button>
        </div>
        <div class="table-wrap" id="casesTable"></div>
      </div>
    </div>
  `;
}

function renderCasesTable() {
  const data = AppState.reqCache;
  if (!data) return;
  let cases = [...data.testCases];
  const search = (document.getElementById('caseSearch')?.value || '').toLowerCase();
  const type = document.getElementById('caseTypeFilter')?.value || '';
  const status = document.getElementById('caseStatusFilter')?.value || '';
  if (search) cases = cases.filter((c) => (c.title + c.tcId + c.requirementText + c.scenarioTitle).toLowerCase().includes(search));
  if (type) cases = cases.filter((c) => c.type === type);
  if (status) cases = cases.filter((c) => c.status === status);

  const el = document.getElementById('casesTable');
  if (!cases.length) {
    el.innerHTML = UI.empty('No test cases match the filters');
    return;
  }
  el.innerHTML = `
    <table class="data">
      <thead><tr>
        <th>ID</th><th>Title</th><th>Scenario</th><th>Type</th><th>Priority</th><th>Complexity</th><th>Status</th>
      </tr></thead>
      <tbody>
        ${cases.map((c) => `
          <tr class="clickable" onclick="openCaseModal(${c.id})">
            <td><span class="avatar">${c.tcId.replace('TC-', '')}</span></td>
            <td><b>${UI.esc(c.title)}</b></td>
            <td style="font-size:12px;color:var(--text-2);max-width:220px">${UI.esc(c.scenarioTitle)}</td>
            <td>${UI.typeBadge(c.type)}</td>
            <td>${UI.badge(c.priority)}</td>
            <td>${UI.badge(c.complexity)}</td>
            <td>${UI.statusClass(c.status)}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function initCasesPanel(data) {
  renderCasesTable();
  const attach = () => {
    document.getElementById('caseSearch').addEventListener('input', renderCasesTable);
    document.getElementById('caseTypeFilter').addEventListener('change', renderCasesTable);
    document.getElementById('caseStatusFilter').addEventListener('change', renderCasesTable);
  };
  attach();
}

function switchTab(name) {
  const content = document.getElementById('content');
  const target = name === 'cases' ? 'cases' : 'overview';
  content.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === target));
  content.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  const panel = content.querySelector(`#tab-${target}`);
  if (panel) panel.classList.add('active');
  if (target === 'cases') renderCasesTable();
}

function tabEstimation(data) {
  const { estimation } = data;
  if (!estimation) return UI.empty('Estimation not available');
  const colors = ['#6366f1', '#8b5cf6', '#a855f7', '#0ea5e9', '#f59e0b', '#10b981'];
  let idx = 0;
  const total = estimation.totalEffortHr;
  return `
    <div class="stat-grid">
      ${statCard(estimation.totalEffortHr, 'Total Effort (hrs)', '&#9203;')}
      ${statCard(estimation.teamSize, 'Team Size', '&#129309;')}
      ${statCard(estimation.durationDays, 'Duration (days)', '&#128197;')}
      ${statCard(estimation.avgPerCaseMin, 'Avg / Case (min)', '&#128337;')}
    </div>
    <div class="card">
      <div class="card-header"><div><h2>Effort Breakdown</h2><div class="sub">Hours estimated across the testing lifecycle phases</div></div></div>
      <div class="card-pad">
        <div class="timeline-bar">
          ${Object.keys(estimation.breakdown).map((k) => {
            const b = estimation.breakdown[k];
            const w = Math.max(8, Math.round((b.hours / total) * 100));
            const color = colors[idx++ % colors.length];
            return `<div style="width:${w}%;background:${color}" title="${k}: ${b.hours}h">${b.percent}%</div>`;
          }).join('')}
        </div>
        <div class="legend">${Object.keys(estimation.breakdown).map((k, i) => `<span><span class="dot" style="background:${colors[i % colors.length]}"></span>${k}</span>`).join('')}</div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Phase</th><th>Hours</th><th>% of Total</th><th>Distribution</th></tr></thead>
            <tbody>
              ${Object.keys(estimation.breakdown).map((k, i) => {
                const b = estimation.breakdown[k];
                return `<tr>
                  <td><b>${k}</b></td><td>${b.hours}</td><td>${b.percent}%</td>
                  <td style="min-width:160px">${UI.progress(b.percent, '')}</td>
                </tr>`;
              }).join('')}
            </tbody>
            <tfoot><tr><td><b>Total</b></td><td><b>${total}</b></td><td><b>100%</b></td><td></td></tr></tfoot>
          </table>
        </div>
        <hr class="divider">
        <div class="section-title">Estimation Basis</div>
        <div class="kv">
          <div class="k">Requirements</div><div>${estimation.inputs.requirements}</div>
          <div class="k">Scenarios</div><div>${estimation.inputs.scenarios}</div>
          <div class="k">Test Cases</div><div>${estimation.inputs.testCases} (High: ${estimation.inputs.high}, Medium: ${estimation.inputs.medium}, Low: ${estimation.inputs.low})</div>
          <div class="k">Workday</div><div>6 productive hours per person per day</div>
        </div>
      </div>
    </div>
  `;
}

function tabReqDefects(data) {
  const { defects, testCases } = data;
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <div style="font-size:13px;color:var(--text-2)"><b>${defects.length}</b> defect(s) linked to this requirement</div>
      <button class="btn btn-primary btn-sm" onclick="openDefectModal(null)">+ New Defect</button>
    </div>
    ${defects.length === 0 ? UI.empty('No defects for this requirement', 'Click "New Defect" to log one, optionally linked to a test case.') : defectsTable(defects, testCases)}
  `;
}

function defectsTable(defects, testCases = []) {
  return `
    <div class="table-wrap">
      <table class="data">
        <thead><tr>
          <th>ID</th><th>Title</th><th>Severity</th><th>Priority</th><th>Status</th><th>Assigned To</th><th>Linked Case</th><th>Reported</th><th></th>
        </tr></thead>
        <tbody>
          ${defects.map((d) => `
            <tr>
              <td><b>${d.defectId}</b></td>
              <td style="max-width:280px"><b>${UI.esc(d.title)}</b><div style="font-size:11.5px;color:var(--text-3)">${UI.esc((d.description || '').slice(0, 60))}</div></td>
              <td>${UI.severityBadge(d.severity)}</td>
              <td>${UI.badge(d.priority)}</td>
              <td>${UI.badge(d.status)}</td>
              <td>${UI.esc(d.assignedTo || '-')}</td>
              <td>${d.linkedTestCaseIds && d.linkedTestCaseIds.length
                ? d.linkedTestCaseIds.map((tid) => {
                    const tc = testCases.find((c) => c.id === tid);
                    return `<span class="badge badge-cyan" style="margin:1px">${tc ? tc.tcId : tid}</span>`;
                  }).join('')
                : '<span style="color:var(--text-3)">-</span>'}</td>
              <td style="font-size:12px;color:var(--text-2)">${fmtDate(d.createdAt)}</td>
              <td>
                <button class="btn btn-outline btn-sm" onclick="openDefectModal(${d.id})">Open</button>
              </td>
            </tr>`).join('') || ''}
        </tbody>
      </table>
    </div>`;
}

/* ------------------------- Defects ------------------------- */
async function renderDefects(content, opts) {
  const defects = await API.listDefects();
  AppState.defects = defects;
  content.innerHTML = `
    <div class="stat-grid">
      ${statCard(defects.length, 'Total Defects', '&#128737;')}
      ${statCard(defects.filter((d) => d.status === 'New').length, 'New', '&#127381;')}
      ${statCard(defects.filter((d) => ['Open', 'In Progress'].includes(d.status)).length, 'Open / In Progress', '&#9888;', 'yellow')}
      ${statCard(defects.filter((d) => d.status === 'Fixed').length, 'Fixed Pending Verify', '&#128296;', 'purple')}
      ${statCard(defects.filter((d) => d.status === 'Closed').length, 'Closed', '&#128504;', 'green')}
      ${statCard(defects.filter((d) => d.severity === 'Critical' || d.severity === 'High').length, 'Critical / High', '&#128308;', 'red')}
    </div>
    <div class="card">
      <div class="card-header">
        <div><h2>Defect Management</h2><div class="sub">Track defects from discovery to closure</div></div>
        <button class="btn btn-primary btn-sm" onclick="openDefectModal(null)">+ New Defect</button>
      </div>
      <div class="card-pad">
        <div class="filter-bar">
          <input class="input" id="defSearch" placeholder="Search defects..." style="max-width:240px">
          <select class="input" id="defStatusFilter" style="max-width:170px">
            <option value="">All Statuses</option>
            <option>New</option><option>Open</option><option>In Progress</option><option>Fixed</option><option>Verified</option><option>Closed</option><option>Rejected</option><option>Deferred</option>
          </select>
          <select class="input" id="defSevFilter" style="max-width:150px">
            <option value="">All Severities</option>
            <option>Critical</option><option>High</option><option>Medium</option><option>Low</option>
          </select>
        </div>
        <div id="defectsTableWrap">
          ${defects.length === 0 ? UI.empty('No defects logged', 'Click "New Defect" to log the first defect from testing.') : defectsTable(defects)}
        </div>
      </div>
    </div>
  `;

  const applyFilters = () => {
    const q = (document.getElementById('defSearch').value || '').toLowerCase();
    const st = document.getElementById('defStatusFilter').value;
    const sev = document.getElementById('defSevFilter').value;
    let filtered = AppState.defects;
    if (q) filtered = filtered.filter((d) => (d.title + d.defectId + d.description).toLowerCase().includes(q));
    if (st) filtered = filtered.filter((d) => d.status === st);
    if (sev) filtered = filtered.filter((d) => d.severity === sev);
    document.getElementById('defectsTableWrap').innerHTML = filtered.length
      ? defectsTable(filtered)
      : UI.empty('No defects match the filters');
  };
  ['defSearch', 'defStatusFilter', 'defSevFilter'].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', applyFilters);
  });
}

function openDefectModal(defectId) {
  const reqId = AppState.reqId;
  const reqCache = AppState.reqCache;
  const defect = defectId != null ? (AppState.defects || []).find((d) => d.id === defectId) : null;
  const prefill = AppState.prefillDefect;
  AppState.prefillDefect = null;
  const cases = reqCache ? reqCache.testCases : [];

  const body = `
    <div class="form-grid">
      <div class="field" style="grid-column:1/-1">
        <label>Defect Title *</label>
        <input class="input" id="defTitle" value="${UI.esc(defect ? defect.title : (prefill ? prefill.title : ''))}" placeholder="Short summary of the defect">
      </div>
      <div class="field" style="grid-column:1/-1">
        <label>Description *</label>
        <textarea class="input" id="defDesc" rows="3" placeholder="Detailed description of the issue">${UI.esc(defect ? defect.description : '')}</textarea>
      </div>
      <div class="field"><label>Severity</label>
        <select class="input" id="defSev">
          ${['Critical', 'High', 'Medium', 'Low'].map((s) => `<option ${(defect ? defect.severity : (prefill ? prefill.severity : 'Medium')) === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Priority</label>
        <select class="input" id="defPrio">
          ${['High', 'Medium', 'Low'].map((s) => `<option ${defect && defect.priority === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Status</label>
        <select class="input" id="defStatus">
          ${['New', 'Open', 'In Progress', 'Fixed', 'Verified', 'Closed', 'Rejected', 'Deferred'].map((s) => `<option ${defect && defect.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Assigned To</label>
        <input class="input" id="defAssignee" value="${UI.esc(defect ? defect.assignedTo : '')}" placeholder="Developer / QA name">
      </div>
      <div class="field" style="grid-column:1/-1"><label>Steps to Reproduce</label>
        <textarea class="input" id="defSteps" rows="3" placeholder="1. Navigate to...\n2. Enter...\n3. Observe...">${UI.esc(defect ? (defect.stepsToReproduce || []).join('\n') : (prefill ? (prefill.stepsToReproduce || '') : ''))}</textarea>
      </div>
      <div class="field"><label>Expected Result</label>
        <input class="input" id="defExpected" value="${UI.esc(defect ? defect.expectedResult : (prefill ? prefill.expectedResult : ''))}">
      </div>
      <div class="field"><label>Actual Result</label>
        <input class="input" id="defActual" value="${UI.esc(defect ? defect.actualResult : (prefill ? prefill.actualResult : ''))}">
      </div>
      ${reqId && cases.length ? `
        <div class="field" style="grid-column:1/-1">
          <label>Link to Test Case(s)</label>
          <select class="input" id="defCaseLink">
            <option value="">None</option>
            ${cases.map((c) => `<option value="${c.id}" ${((defect && defect.linkedTestCaseIds.includes(c.id)) || (prefill && prefill.linkedTestCaseIds && prefill.linkedTestCaseIds.includes(c.id))) ? 'selected' : ''}>${c.tcId} - ${UI.esc(c.title)}</option>`).join('')}
          </select>
        </div>` : ''}
    </div>
  `;

  const { close } = UI.modal({
    title: defect ? `Edit ${defect.defectId}` : 'New Defect',
    body,
    size: 'lg',
    footer: `
      ${defect ? `<button class="btn btn-danger" id="defDelete">Delete</button>` : ''}
      <button class="btn" id="defCancel">Cancel</button>
      <button class="btn btn-primary" id="defSave">${defect ? 'Save Changes' : 'Log Defect'}</button>
    `
  });

  document.getElementById('defCancel').addEventListener('click', close);
  document.getElementById('defSave').addEventListener('click', async () => {
    const title = document.getElementById('defTitle').value.trim();
    const description = document.getElementById('defDesc').value.trim();
    if (!title || !description) return UI.toast('Title and description are required', 'error');
    const payload = {
      title, description,
      severity: document.getElementById('defSev').value,
      priority: document.getElementById('defPrio').value,
      status: document.getElementById('defStatus').value,
      assignedTo: document.getElementById('defAssignee').value.trim(),
      stepsToReproduce: document.getElementById('defSteps').value.split('\n').filter((s) => s.trim()),
      expectedResult: document.getElementById('defExpected').value.trim(),
      actualResult: document.getElementById('defActual').value.trim()
    };
    const linkEl = document.getElementById('defCaseLink');
    if (linkEl && linkEl.value) payload.linkedTestCaseIds = [parseInt(linkEl.value, 10)];
    if (reqId) payload.requirementId = reqId;

    try {
      if (defect) {
        await API.updateDefect(defect.id, payload);
        UI.toast(`${defect.defectId} updated`, 'success');
      } else {
        const created = await API.createDefect(payload);
        UI.toast(`Defect ${created.defectId} logged`, 'success');
      }
      close();
      if (AppState.reqId) navigate('requirements', { reqId: AppState.reqId });
      else navigate('defects');
    } catch (e) {
      UI.toast(e.message, 'error');
    }
  });

  if (defect) {
    document.getElementById('defDelete').addEventListener('click', () => {
      close();
      UI.confirmDialog('Delete Defect', `Delete ${defect.defectId}: "${defect.title}"?`, async () => {
        await API.deleteDefect(defect.id);
        UI.toast('Defect deleted', 'success');
        if (AppState.reqId) navigate('requirements', { reqId: AppState.reqId });
        else navigate('defects');
      });
    });
  }
}

/* ------------------------- Test Case Modal ------------------------- */
function openCaseModal(caseId) {
  const data = AppState.reqCache;
  if (!data) return;
  const tc = data.testCases.find((c) => c.id === caseId);
  if (!tc) return;
  const defects = data.defects || [];

  const body = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <span class="badge badge-indigo">${tc.tcId}</span>
      ${UI.typeBadge(tc.type)}
      ${UI.badge(tc.priority)}
      ${UI.badge(tc.complexity)}
    </div>
    <h4 style="margin-bottom:12px;font-size:15px">${UI.esc(tc.title)}</h4>

    <div class="section-title">Preconditions</div>
    <p style="font-size:13px;color:var(--text-2)">${UI.esc(tc.preconditions)}</p>

    <div class="section-title">Test Data</div>
    <p style="font-size:13px;color:var(--text-2)">${UI.esc(tc.testData || '-')}</p>

    <div class="section-title">Steps</div>
    <ol class="step-list">
      ${tc.steps.map((s) => `<li>${UI.esc(s)}</li>`).join('')}
    </ol>

    <div class="section-title">Expected Result</div>
    <p style="font-size:13px;color:var(--text-2)">${UI.esc(tc.expectedResult)}</p>

    <div class="section-title">Execution</div>
    <div class="field">
      <label>Status</label>
      <select class="input" id="caseStatus">
        <option ${tc.status === 'Not Executed' ? 'selected' : ''}>Not Executed</option>
        <option ${tc.status === 'Passed' ? 'selected' : ''}>Passed</option>
        <option ${tc.status === 'Failed' ? 'selected' : ''}>Failed</option>
        <option ${tc.status === 'Blocked' ? 'selected' : ''}>Blocked</option>
      </select>
    </div>
    <div class="field">
      <label>Actual Result / Comments</label>
      <textarea class="input" id="caseActual" rows="3" placeholder="Record what actually happened during execution">${UI.esc(tc.actualResult)}</textarea>
    </div>
    ${tc.linkedDefectIds && tc.linkedDefectIds.length ? `
      <div class="section-title">Linked Defects</div>
      ${tc.linkedDefectIds.map((did) => {
        const d = defects.find((x) => x.id === did);
        return d ? `<div style="margin-bottom:6px">${UI.badge(d.status)} <b>${d.defectId}</b> - ${UI.esc(d.title)}</div>` : '';
      }).join('')}
    ` : ''}
  `;

  const { close } = UI.modal({
    title: `Execute Test Case ${tc.tcId}`,
    body,
    size: 'lg',
    footer: `
      <button class="btn" id="caseCancel">Close</button>
      ${tc.status === 'Failed' ? `<button class="btn btn-danger" id="caseNewDefect">+ Log Defect</button>` : ''}
      <button class="btn btn-primary" id="caseSave">Save Result</button>
    `
  });

  document.getElementById('caseCancel').addEventListener('click', close);
  document.getElementById('caseSave').addEventListener('click', async () => {
    const status = document.getElementById('caseStatus').value;
    const actualResult = document.getElementById('caseActual').value.trim();
    await API.updateTestCase(tc.id, { status, actualResult });
    UI.toast(`${tc.tcId} marked as ${status}`, 'success');
    close();
    navigate('requirements', { reqId: AppState.reqId });
  });

  const newDefectBtn = document.getElementById('caseNewDefect');
  if (newDefectBtn) {
    newDefectBtn.addEventListener('click', () => {
      close();
      AppState.prefillDefect = { title: `[${tc.tcId}] ${tc.title}`, stepsToReproduce: tc.steps.join('\n'), expectedResult: tc.expectedResult, actualResult: document.getElementById('caseActual').value, linkedTestCaseIds: [tc.id], severity: 'High' };
      openDefectModal(null);
    });
  }
}

async function executeAll(status) {
  const data = AppState.reqCache;
  if (!data) return;
  UI.confirmDialog(`Mark all as ${status}`, `Set all test cases of '${data.requirement.title}' to ${status}?`, async () => {
    for (const c of data.testCases) {
      await API.updateTestCase(c.id, { status, actualResult: c.actualResult || (status === 'Passed' ? 'Verified successfully as expected.' : '') });
    }
    UI.toast(`All test cases marked as ${status}`, 'success');
    navigate('requirements', { reqId: AppState.reqId });
  });
}

/* ------------------------- Reports ------------------------- */
async function renderReports(content, opts) {
  const reports = await API.reports();
  const total = Object.values(reports.byStatus).reduce((a, b) => a + b, 0);
  const executed = total - (reports.byStatus['Not Executed'] || 0);
  const passed = reports.byStatus.Passed || 0;
  const failed = reports.byStatus.Failed || 0;
  const blocked = reports.byStatus.Blocked || 0;
  const passRate = executed ? Math.round((passed / executed) * 100) : 0;

  content.innerHTML = `
    <div class="stat-grid">
      ${statCard(total, 'Total Cases', '&#128203;')}
      ${statCard(executed, 'Executed', '&#9889;')}
      ${statCard(passRate + '%', 'Pass Rate', '&#10004;', 'green')}
      ${statCard(failed, 'Failed', '&#10008;', 'red')}
      ${statCard(blocked, 'Blocked', '&#128721;', 'yellow')}
      ${statCard(reports.reqCoverage.length, 'Requirements', '&#128196;')}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h2>Execution Summary</h2><div class="sub">Distribution of test case status</div></div>
        <div class="card-pad">
          ${hbar('Passed', reports.byStatus.Passed || 0, total, '#16a34a')}
          ${hbar('Failed', reports.byStatus.Failed || 0, total, '#dc2626')}
          ${hbar('Blocked', reports.byStatus.Blocked || 0, total, '#d97706')}
          ${hbar('Not Executed', reports.byStatus['Not Executed'] || 0, total, '#94a3b8')}
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>Positive vs Negative</h2><div class="sub">Test case design mix</div></div>
        <div class="card-pad">
          ${hbar('Positive', reports.byType.Positive || 0, total, '#16a34a')}
          ${hbar('Negative', reports.byType.Negative || 0, total, '#dc2626')}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h2>Defect by Status</h2></div>
        <div class="card-pad">
          ${Object.keys(reports.defectByStatus).length ? Object.keys(reports.defectByStatus).map((k) => hbar(k, reports.defectByStatus[k], totalDefects(reports), colorForStatus(k))).join('') : UI.empty('No defects')}
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>Defect by Severity</h2></div>
        <div class="card-pad">
          ${Object.keys(reports.defectBySeverity).length ? ['Critical', 'High', 'Medium', 'Low'].filter((k) => reports.defectBySeverity[k]).map((k) => hbar(k, reports.defectBySeverity[k], totalDefects(reports), sevColor(k))).join('') : UI.empty('No defects')}
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:20px">
      <div class="card-header"><h2>Scenario-wise Execution</h2><div class="sub">Pass / fail status across test scenarios</div></div>
      <div class="card-pad">
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Scenario</th><th>Total</th><th>Passed</th><th>Failed</th><th>Blocked</th><th>Not Executed</th><th>Pass Rate</th></tr></thead>
            <tbody>
              ${Object.keys(reports.byScenario).map((sc) => {
                const s = reports.byScenario[sc];
                const rate = s.total ? Math.round((s.passed / s.total) * 100) : 0;
                return `<tr>
                  <td><b>${UI.esc(sc)}</b></td><td>${s.total}</td>
                  <td><span style="color:var(--success);font-weight:700">${s.passed}</span></td>
                  <td><span style="color:var(--danger);font-weight:700">${s.failed}</span></td>
                  <td><span style="color:var(--warning);font-weight:700">${s.blocked}</span></td>
                  <td>${s.notExecuted}</td>
                  <td style="min-width:140px">${UI.progress(rate, rate >= 80 ? 'p-green' : rate >= 50 ? 'p-yellow' : 'p-red')} <span style="font-size:12px">${rate}%</span></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h2>Requirement Coverage</h2><div class="sub">Execution coverage per requirement</div></div>
      <div class="card-pad">
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Requirement</th><th>Test Cases</th><th>Executed</th><th>Coverage</th><th>Defects</th></tr></thead>
            <tbody>
              ${reports.reqCoverage.map((r) => `<tr>
                <td><b>${UI.esc(r.title)}</b></td>
                <td>${r.total}</td><td>${r.executed}</td>
                <td style="min-width:160px">${UI.progress(r.executionRate, r.executionRate >= 80 ? 'p-green' : 'p-yellow')} <span style="font-size:12px">${r.executionRate}%</span></td>
                <td><span class="badge ${r.defects > 0 ? 'badge-red' : 'badge-gray'}">${r.defects}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function totalDefects(reports) {
  return Object.values(reports.defectByStatus).reduce((a, b) => a + b, 0) || 1;
}

function colorForStatus(status) {
  const m = { 'New': '#3b82f6', 'Open': '#3b82f6', 'In Progress': '#f59e0b', 'Fixed': '#8b5cf6', 'Verified': '#06b6d4', 'Closed': '#16a34a', 'Rejected': '#dc2626', 'Deferred': '#94a3b8' };
  return m[status] || '#94a3b8';
}
function sevColor(sev) {
  const m = { 'Critical': '#dc2626', 'High': '#dc2626', 'Medium': '#f59e0b', 'Low': '#16a34a' };
  return m[sev] || '#94a3b8';
}

function hbar(label, count, total, color) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return `
    <div class="hbar-row">
      <span class="hbar-label">${UI.esc(label)}</span>
      <div class="hbar-track"><div class="hbar-fill small" style="width:${pct}%;background:${color}">${count}</div></div>
      <span style="width:44px;font-size:12px;font-weight:700;text-align:right">${pct}%</span>
    </div>`;
}

/* ------------------------- Global Estimation ------------------------- */
async function renderEstimation(content, opts) {
  const requirements = await API.listRequirements();
  const rows = [];
  for (const r of requirements) {
    const data = await API.getRequirement(r.id);
    rows.push({ requirement: r, estimation: data.estimation });
  }
  if (!rows.length) {
    content.innerHTML = `
      <div class="card">
        <div class="card-pad">
          ${UI.empty('No data to estimate', 'Generate test artifacts from a requirement document first. Estimation is derived from the number and complexity of generated test cases.')}
        </div>
      </div>`;
    return;
  }

  const totals = rows.reduce((acc, r) => {
    acc.hours += r.estimation.totalEffortHr;
    acc.days += r.estimation.durationDays;
    acc.cases += r.estimation.inputs.testCases;
    acc.scenarios += r.estimation.inputs.scenarios;
    return acc;
  }, { hours: 0, days: 0, cases: 0, scenarios: 0 });
  const totalTeam = rows.length ? Math.max(...rows.map((r) => r.estimation.teamSize)) : 1;

  content.innerHTML = `
    <div class="stat-grid">
      ${statCard(Math.round(totals.hours * 10) / 10, 'Total Effort (hrs)', '&#9203;')}
      ${statCard(Math.round(totals.days * 10) / 10, 'Total Duration (days)', '&#128197;')}
      ${statCard(totalTeam, 'Suggested Team Size', '&#129309;')}
      ${statCard(totals.cases, 'Total Test Cases', '&#9989;')}
      ${statCard(rows.length, 'Requirements', '&#128196;')}
      ${statCard(totals.scenarios, 'Total Scenarios', '&#129466;')}
    </div>

    <div class="card">
      <div class="card-header"><div><h2>Estimation by Requirement</h2><div class="sub">Effort is computed from the count and complexity of generated test artifacts</div></div></div>
      <div class="card-pad">
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Requirement</th><th>Scenarios</th><th>Test Cases</th><th>Effort (hrs)</th><th>Team</th><th>Duration (days)</th><th>Action</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr>
                <td><b>${UI.esc(r.requirement.title)}</b> ${UI.badge(r.requirement.type)}</td>
                <td>${r.estimation.inputs.scenarios}</td>
                <td>${r.estimation.inputs.testCases} <span style="font-size:11px;color:var(--text-3)">(H:${r.estimation.inputs.high} M:${r.estimation.inputs.medium} L:${r.estimation.inputs.low})</span></td>
                <td><b>${r.estimation.totalEffortHr}</b></td>
                <td>${r.estimation.teamSize}</td>
                <td>${r.estimation.durationDays}</td>
                <td><button class="btn btn-outline btn-sm" onclick="navigate('requirements',{reqId:${r.requirement.id},tab:'estimation'})">View Detail</button></td>
              </tr>`).join('')}
            </tbody>
            <tfoot><tr><td><b>Total</b></td><td><b>${totals.scenarios}</b></td><td><b>${totals.cases}</b></td><td><b>${Math.round(totals.hours * 10) / 10}</b></td><td>${totalTeam}</td><td><b>${Math.round(totals.days * 10) / 10}</b></td><td></td></tr></tfoot>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ------------------------- Helpers ------------------------- */
function fmtDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/* ------------------------- Init ------------------------- */
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});
document.getElementById('quick-new').addEventListener('click', () => navigate('requirements', { new: 1 }));

navigate('dashboard');
