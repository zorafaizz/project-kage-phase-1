export const CONTROL_CENTER_CSS = `
:root {
  --bg: #FFFDF5;
  --ink: #111111;
  --surface: #FFFFFF;
  --yellow: #FFE500;
  --mint: #7BF1A8;
  --coral: #FF5D5D;
  --sky: #70D6FF;
  --lilac: #C8B6FF;
  --muted: #525252;
  --border: 3px solid #111111;
  --shadow: 5px 5px 0 #111111;
  --shadow-sm: 3px 3px 0 #111111;
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background-color: var(--bg);
  background-image: radial-gradient(#111111 1.15px, transparent 1.15px);
  background-size: 22px 22px;
  color: var(--ink);
  font-family: var(--font-sans);
  line-height: 1.45;
}

.hidden { display: none !important; }

.container {
  max-width: 1260px;
  margin: 0 auto;
  padding: 20px 18px 48px;
}

.brutal-card {
  background: var(--surface);
  border: var(--border);
  box-shadow: var(--shadow);
  padding: 18px;
}

.brutal-btn {
  appearance: none;
  border: var(--border);
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-mono);
  font-weight: 800;
  font-size: 13px;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  padding: 9px 14px;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  transition: transform 90ms ease, box-shadow 90ms ease, background-color 120ms ease;
}

.brutal-btn:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow: 4px 4px 0 var(--ink);
}
.brutal-btn:active:not(:disabled) {
  transform: translate(3px, 3px);
  box-shadow: 0 0 0 var(--ink);
}
.brutal-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-yellow { background: var(--yellow); }
.btn-mint { background: var(--mint); }
.btn-coral { background: var(--coral); color: #111111; }
.btn-sky { background: var(--sky); }
.btn-lilac { background: var(--lilac); }
.btn-sm { padding: 6px 10px; font-size: 11px; }

.brutal-input, .brutal-select {
  width: 100%;
  border: var(--border);
  background: #FFFFFF;
  color: var(--ink);
  padding: 10px 12px;
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 700;
  outline: none;
}
.brutal-input:focus, .brutal-select:focus {
  background: #FFF9C4;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 2px solid var(--ink);
  padding: 3px 9px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  background: var(--surface);
}
.badge-mint { background: var(--mint); }
.badge-yellow { background: var(--yellow); }
.badge-coral { background: var(--coral); }
.badge-sky { background: var(--sky); }
.badge-lilac { background: var(--lilac); }

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 2px solid var(--ink);
  display: inline-block;
}
.dot-live { background: #16A34A; animation: pulse 1.6s infinite; }
.dot-warn { background: #F59E0B; }
.dot-off { background: #DC2626; }

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.25); }
}

/* Auth Gate */
.auth-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.auth-box {
  width: 100%;
  max-width: 460px;
  background: var(--surface);
  border: var(--border);
  box-shadow: 8px 8px 0 var(--ink);
  padding: 26px;
}
.auth-banner {
  background: var(--yellow);
  border: var(--border);
  padding: 10px 12px;
  font-family: var(--font-mono);
  font-weight: 900;
  font-size: 13px;
  margin-bottom: 16px;
}
.auth-title {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

/* Top Bar */
.topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  background: var(--yellow);
  border: var(--border);
  box-shadow: var(--shadow);
  padding: 14px 18px;
  margin-bottom: 18px;
}
.brand-title {
  margin: 0;
  font-size: 22px;
  font-weight: 900;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}
.brand-sub {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
}
.topbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

/* KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.kpi-card {
  background: var(--surface);
  border: var(--border);
  box-shadow: var(--shadow);
  padding: 14px 16px;
}
.kpi-label {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  color: var(--muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 22px;
  font-weight: 900;
  font-family: var(--font-mono);
}
.kpi-sub {
  margin-top: 4px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 12px;
}
.section-title {
  margin: 0;
  font-size: 17px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

/* Accounts Grid */
.accounts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.account-card {
  background: var(--surface);
  border: var(--border);
  box-shadow: var(--shadow);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.account-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.account-alias {
  font-family: var(--font-mono);
  font-size: 20px;
  font-weight: 900;
  text-transform: uppercase;
}
.account-meta {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}
.account-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

/* Main Split */
.main-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 16px;
  margin-bottom: 18px;
}

/* Feed */
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.feed-list {
  border: var(--border);
  background: #FAF8F0;
  height: 360px;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.feed-item {
  border: 2px solid var(--ink);
  background: var(--surface);
  padding: 9px 11px;
  box-shadow: 2px 2px 0 var(--ink);
  font-family: var(--font-mono);
  font-size: 12px;
}
.feed-item-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-weight: 800;
  margin-bottom: 4px;
}

/* Lab Runner & Table */
.runner-row {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 8px;
  margin-bottom: 12px;
}
.table-wrap {
  border: var(--border);
  overflow-x: auto;
  background: var(--surface);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--font-mono);
  font-size: 12px;
}
th, td {
  border-bottom: 2px solid var(--ink);
  border-right: 2px solid var(--ink);
  padding: 8px 10px;
  text-align: left;
}
th:last-child, td:last-child { border-right: none; }
tr:last-child td { border-bottom: none; }
th {
  background: var(--lilac);
  font-weight: 900;
  text-transform: uppercase;
}

/* Modal / Pairing Drawer */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(17, 17, 17, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  z-index: 50;
}
.modal-card {
  width: 100%;
  max-width: 540px;
  background: var(--surface);
  border: 4px solid var(--ink);
  box-shadow: 10px 10px 0 var(--ink);
  padding: 20px;
  max-height: 92vh;
  overflow-y: auto;
}
.pairing-code-big {
  background: var(--yellow);
  border: var(--border);
  box-shadow: var(--shadow-sm);
  padding: 16px;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 32px;
  font-weight: 900;
  letter-spacing: 0.12em;
  margin: 12px 0;
}
.qr-frame {
  border: var(--border);
  background: #FFFFFF;
  box-shadow: var(--shadow-sm);
  padding: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 12px 0;
}
.qr-frame svg {
  max-width: 280px;
  width: 100%;
  height: auto;
}
.stage-steps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin: 10px 0;
}
.stage-step {
  border: 2px solid var(--ink);
  padding: 6px 4px;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 800;
  background: #F4F4F0;
}
.stage-step.active { background: var(--yellow); }
.stage-step.done { background: var(--mint); }
.stage-step.err { background: var(--coral); }

.json-box {
  background: #141414;
  color: #F8FAFC;
  border: var(--border);
  padding: 12px;
  font-family: var(--font-mono);
  font-size: 12px;
  overflow: auto;
  max-height: 300px;
  white-space: pre-wrap;
  word-break: break-word;
}

.alert-box {
  border: var(--border);
  padding: 10px 12px;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 800;
  margin-top: 10px;
}
.alert-coral { background: var(--coral); }
.alert-mint { background: var(--mint); }
.alert-sky { background: var(--sky); }

@media (max-width: 960px) {
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .accounts-grid { grid-template-columns: 1fr; }
  .main-grid { grid-template-columns: 1fr; }
  .runner-row { grid-template-columns: 1fr; }
}
`;

export const CONTROL_CENTER_JS = `
(() => {
  'use strict';

  const state = {
    authenticated: false,
    snapshot: null,
    events: [],
    filter: 'ALL',
    sseConnected: false,
    eventSource: null,
    pairingModal: null
  };

  const $ = (id) => document.getElementById(id);

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'className') node.className = v;
        else if (k === 'disabled') node.disabled = Boolean(v);
        else node.setAttribute(k, String(v));
      }
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  async function api(url, method, body) {
    const headers = { 'Accept': 'application/json' };
    if (method && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      headers['X-Kage-CSRF'] = '1';
    }
    const res = await fetch(url, {
      method: method || 'GET',
      credentials: 'same-origin',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    return { ok: res.ok, status: res.status, data };
  }

  function setAuthError(msg) {
    const box = $('auth-error');
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
    } else {
      box.classList.remove('hidden');
      box.textContent = msg;
    }
  }

  function updateSseBadge() {
    const badge = $('sse-badge');
    clearNode(badge);
    const dot = el('span', { className: state.sseConnected ? 'dot dot-live' : 'dot dot-warn' });
    badge.appendChild(dot);
    badge.appendChild(el('span', null, state.sseConnected ? 'SSE LIVE' : 'RECONNECTING'));
    badge.className = state.sseConnected ? 'badge badge-mint' : 'badge badge-yellow';
  }

  function renderKpis() {
    const snap = state.snapshot;
    if (!snap) return;

    const accounts = snap.accounts || [];
    const linkedCount = accounts.filter((a) => a.lifecycleState === 'CONNECTED' || a.lifecycleState === 'READY').length;
    $('kpi-linked').textContent = linkedCount + ' / ' + accounts.length;
    $('kpi-linked-sub').textContent = accounts.filter((a) => a.credsMeta && a.credsMeta.resumable).length + ' resumable creds';

    const man = snap.approvalManifest || {};
    $('kpi-approval').textContent = String(man.mode || 'disabled').toUpperCase();
    $('kpi-approval-card').style.background = man.mode === 'disabled' ? '#FFFFFF' : '#7BF1A8';
    if (man.expiresAt) {
      const remMs = Date.parse(man.expiresAt) - Date.now();
      const remMin = Math.max(0, Math.floor(remMs / 60000));
      $('kpi-approval-sub').textContent = remMs > 0 ? ('Expires in ' + remMin + 'm') : 'EXPIRED';
    } else {
      $('kpi-approval-sub').textContent = 'No active expiry';
    }

    const ks = Boolean(snap.killSwitchActive);
    $('kpi-kill').textContent = ks ? 'ACTIVE (HALTED)' : 'ARMED / CLEAR';
    $('kpi-kill-card').style.background = ks ? '#FF5D5D' : '#FFFFFF';
    $('kpi-kill-sub').textContent = snap.controllerRunning ? 'UDS Controller UP' : 'UDS Controller OFF';
    $('btn-kill').classList.toggle('hidden', ks);
    $('btn-rearm').classList.toggle('hidden', !ks);

    const runs = snap.recentRuns || [];
    $('kpi-runs').textContent = String(runs.length);
    const okCount = runs.filter((r) => r.status === 'SUCCEEDED').length;
    $('kpi-runs-sub').textContent = okCount + ' succeeded recent';
  }

  function statusBadgeClass(lifecycle) {
    if (lifecycle === 'CONNECTED' || lifecycle === 'READY') return 'badge badge-mint';
    if (lifecycle === 'PAIRING') return 'badge badge-yellow';
    if (lifecycle === 'RESTRICTED' || lifecycle === 'DEGRADED') return 'badge badge-coral';
    if (lifecycle === 'PENDING_OWNER') return 'badge badge-sky';
    return 'badge';
  }

  function renderAccounts() {
    const grid = $('accounts-grid');
    clearNode(grid);
    const snap = state.snapshot;
    if (!snap) return;

    for (const acc of snap.accounts || []) {
      const card = el('div', { className: 'account-card' });
      const top = el('div', { className: 'account-top' });
      const left = el('div');
      left.appendChild(el('div', { className: 'account-alias' }, acc.alias + ' — ' + acc.engineRole));
      left.appendChild(el('div', { className: 'account-meta' }, acc.role + ' · ' + (acc.deviceContext || 'n/a')));
      top.appendChild(left);

      const badge = el('span', { className: statusBadgeClass(acc.lifecycleState) }, acc.lifecycleState);
      top.appendChild(badge);
      card.appendChild(top);

      const metaRow = el('div', { className: 'filter-row' });
      const hasCreds = acc.credsMeta && acc.credsMeta.resumable;
      metaRow.appendChild(
        el('span', { className: hasCreds ? 'badge badge-mint' : 'badge' }, hasCreds ? 'CREDS READY (RESUMABLE)' : 'NO CREDS')
      );
      if (acc.activePairing && acc.activePairing.active) {
        metaRow.appendChild(el('span', { className: 'badge badge-yellow' }, 'PAIRING: ' + acc.activePairing.stage));
      }
      card.appendChild(metaRow);

      const actions = el('div', { className: 'account-actions' });
      if (acc.alias === 'wa-04') {
        const obsBtn = el('button', { className: 'brutal-btn btn-sky btn-sm', type: 'button' }, 'REGISTER OBSERVER');
        obsBtn.addEventListener('click', () => registerObserver(acc.alias));
        actions.appendChild(obsBtn);
      } else {
        const codeBtn = el('button', { className: 'brutal-btn btn-yellow btn-sm', type: 'button', disabled: hasCreds }, 'PAIR CODE');
        codeBtn.addEventListener('click', () => openPairingModal(acc.alias, 'code'));
        actions.appendChild(codeBtn);

        const qrBtn = el('button', { className: 'brutal-btn btn-sky btn-sm', type: 'button', disabled: hasCreds }, 'PAIR QR');
        qrBtn.addEventListener('click', () => openPairingModal(acc.alias, 'qr'));
        actions.appendChild(qrBtn);

        if (hasCreds) {
          const resBtn = el('button', { className: 'brutal-btn btn-mint btn-sm', type: 'button' }, 'RESUME');
          resBtn.addEventListener('click', () => startResume(acc.alias));
          actions.appendChild(resBtn);
        }

        const rstBtn = el('button', { className: 'brutal-btn btn-coral btn-sm', type: 'button' }, 'RESET');
        rstBtn.addEventListener('click', () => resetAccount(acc.alias));
        actions.appendChild(rstBtn);
      }

      card.appendChild(actions);
      grid.appendChild(card);
    }
  }

  function renderFeed() {
    const list = $('feed-list');
    clearNode(list);
    const items = state.events.filter((ev) => state.filter === 'ALL' || ev.category.toUpperCase() === state.filter);
    if (items.length === 0) {
      list.appendChild(el('div', { className: 'account-meta' }, 'No realtime events yet for filter ' + state.filter));
      return;
    }

    for (let i = items.length - 1; i >= 0; i--) {
      const ev = items[i];
      const item = el('div', { className: 'feed-item' });
      const top = el('div', { className: 'feed-item-top' });
      const tag = el('span', { className: 'badge badge-lilac' }, (ev.category || 'sys').toUpperCase() + ' · ' + ev.type);
      top.appendChild(tag);
      top.appendChild(el('span', null, (ev.timestamp || '').slice(11, 19) + 'Z'));
      item.appendChild(top);
      item.appendChild(el('div', null, (ev.alias ? '[' + ev.alias + '] ' : '') + ev.message));
      list.appendChild(item);
    }
  }

  function renderRuns() {
    const tbody = $('runs-tbody');
    clearNode(tbody);
    const runs = (state.snapshot && state.snapshot.recentRuns) || [];
    if (runs.length === 0) {
      const tr = el('tr');
      const td = el('td', { colspan: '6' }, 'No lab runs recorded yet. Run a mock scenario above.');
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const r of runs) {
      const tr = el('tr');
      tr.appendChild(el('td', null, r.run_id));
      tr.appendChild(el('td', null, r.case_id));
      tr.appendChild(el('td', null, r.mode + ' / ' + r.engine_role));
      const stTd = el('td');
      const cls = r.status === 'SUCCEEDED' ? 'badge badge-mint' : r.status === 'BLOCKED' ? 'badge badge-coral' : 'badge badge-yellow';
      stTd.appendChild(el('span', { className: cls }, r.status));
      tr.appendChild(stTd);
      tr.appendChild(el('td', null, r.duration_ms !== null && r.duration_ms !== undefined ? (r.duration_ms + 'ms') : '-'));
      const actTd = el('td');
      const btn = el('button', { className: 'brutal-btn btn-sm', type: 'button' }, 'INSPECT');
      btn.addEventListener('click', () => inspectEvidence(r.run_id));
      actTd.appendChild(btn);
      tr.appendChild(actTd);
      tbody.appendChild(tr);
    }
  }

  function renderPolicyBox() {
    const box = $('policy-json');
    if (!state.snapshot) return;
    box.textContent = JSON.stringify({
      approvalManifest: state.snapshot.approvalManifest,
      controllerRunning: state.snapshot.controllerRunning,
      builds: state.snapshot.builds
    }, null, 2);
  }

  function renderAll() {
    renderKpis();
    renderAccounts();
    renderFeed();
    renderRuns();
    renderPolicyBox();
    renderPairingModalContent();
  }

  function renderPairingModalContent() {
    const modal = $('pairing-modal');
    if (!state.pairingModal) {
      modal.classList.add('hidden');
      return;
    }
    modal.classList.remove('hidden');
    const pm = state.pairingModal;
    $('modal-title').textContent = 'PAIRING // ' + pm.alias.toUpperCase() + ' (' + pm.method.toUpperCase() + ')';
    $('modal-status-msg').textContent = pm.lastMessage || 'Ready';

    const form = $('modal-code-form');
    form.classList.toggle('hidden', pm.method !== 'code' || pm.started);

    const active = pm.activeSnapshot;
    const stage = (active && active.stage) || (pm.started ? 'HANDSHAKE' : 'IDLE');
    const stages = ['HANDSHAKE', pm.method === 'qr' ? 'QR_READY' : 'CODE_READY', 'RESTART_515', 'CONNECTED'];
    const stageRow = $('modal-stages');
    clearNode(stageRow);
    const activeIdx = stages.indexOf(stage);
    stages.forEach((s, idx) => {
      let cls = 'stage-step';
      if (stage === 'FAILED' || stage === 'CANCELLED') cls += idx === 0 ? ' err' : '';
      else if (stage === 'CONNECTED' || (activeIdx > idx)) cls += ' done';
      else if (activeIdx === idx) cls += ' active';
      stageRow.appendChild(el('div', { className: cls }, s));
    });

    const codeBox = $('modal-code-display');
    if (active && active.pairingCodeFormatted) {
      codeBox.classList.remove('hidden');
      $('modal-code-value').textContent = active.pairingCodeFormatted;
    } else {
      codeBox.classList.add('hidden');
    }

    const qrBox = $('modal-qr-display');
    clearNode(qrBox);
    if (active && active.qrSvg) {
      qrBox.classList.remove('hidden');
      const parser = new DOMParser();
      const doc = parser.parseFromString(active.qrSvg, 'image/svg+xml');
      const svg = doc.documentElement;
      if (svg && svg.nodeName.toLowerCase() === 'svg') {
        qrBox.appendChild(document.importNode(svg, true));
      }
    } else {
      qrBox.classList.add('hidden');
    }

    $('modal-cancel-btn').disabled = !(active && active.active);
  }

  async function refreshState() {
    const res = await api('/api/state', 'GET');
    if (res.status === 401) {
      showLogin();
      return;
    }
    if (res.ok) {
      state.snapshot = res.data;
      if (state.pairingModal) {
        const snapMap = res.data.activePairings || {};
        const latest = snapMap[state.pairingModal.alias];
        if (latest) {
          state.pairingModal.activeSnapshot = latest;
          state.pairingModal.lastMessage = latest.lastMessage || state.pairingModal.lastMessage;
        }
      }
      renderAll();
    }
  }

  function connectSse() {
    if (state.eventSource) {
      state.eventSource.close();
      state.eventSource = null;
    }
    const es = new EventSource('/api/events');
    state.eventSource = es;

    es.onopen = () => {
      state.sseConnected = true;
      updateSseBadge();
    };

    es.onerror = () => {
      state.sseConnected = false;
      updateSseBadge();
    };

    es.addEventListener('kage', (evt) => {
      try {
        const ev = JSON.parse(evt.data);
        state.events.push(ev);
        if (state.events.length > 150) state.events.shift();

        if (state.pairingModal && ev.alias === state.pairingModal.alias) {
          if (!state.pairingModal.activeSnapshot) state.pairingModal.activeSnapshot = { active: true, stage: 'HANDSHAKE' };
          const snap = state.pairingModal.activeSnapshot;
          state.pairingModal.lastMessage = ev.message;
          if (ev.type === 'pairing.code' && ev.data && ev.data.codeFormatted) {
            snap.stage = 'CODE_READY';
            snap.pairingCodeFormatted = ev.data.codeFormatted;
          } else if (ev.type === 'pairing.qr' && ev.data && ev.data.qrSvg) {
            snap.stage = 'QR_READY';
            snap.qrSvg = ev.data.qrSvg;
          } else if (ev.type === 'pairing.restart_515') {
            snap.stage = 'RESTART_515';
          } else if (ev.type === 'pairing.connected') {
            snap.stage = 'CONNECTED';
            snap.active = false;
            snap.qrSvg = undefined;
            void refreshState();
          } else if (ev.type === 'pairing.failed' || ev.type === 'pairing.cancelled') {
            snap.stage = ev.type === 'pairing.cancelled' ? 'CANCELLED' : 'FAILED';
            snap.active = false;
            void refreshState();
          }
        } else if (ev.category === 'runs' || ev.category === 'policy' || ev.type === 'pairing.connected') {
          void refreshState();
        }

        renderFeed();
        renderPairingModalContent();
      } catch {
        // Ignore malformed frame
      }
    });
  }

  function openPairingModal(alias, method) {
    state.pairingModal = {
      alias,
      method,
      started: method === 'qr',
      lastMessage: method === 'code' ? 'Enter E.164 digits (e.g. 62812...) to request an 8-character pairing code.' : 'Starting WhatsApp QR handshake...',
      activeSnapshot: null
    };
    $('modal-phone-input').value = '';
    $('modal-custom-code').value = '';
    renderPairingModalContent();
    if (method === 'qr') {
      void beginPairing(alias, 'qr');
    }
  }

  async function beginPairing(alias, method, phoneDigits, customCode) {
    const res = await api('/api/pairing/start', 'POST', { alias, method, phoneDigits, customCode });
    if (!res.ok) {
      if (state.pairingModal) {
        state.pairingModal.started = true;
        state.pairingModal.lastMessage = res.data.reason || res.data.error || ('Error ' + res.status);
        state.pairingModal.activeSnapshot = { active: false, stage: 'FAILED' };
        renderPairingModalContent();
      }
      return;
    }
    if (state.pairingModal) {
      state.pairingModal.started = true;
      state.pairingModal.activeSnapshot = res.data.snapshot;
      state.pairingModal.lastMessage = res.data.snapshot.lastMessage;
      renderPairingModalContent();
    }
  }

  async function startResume(alias) {
    state.pairingModal = {
      alias,
      method: 'resume',
      started: true,
      lastMessage: 'Resuming persisted credentials...',
      activeSnapshot: { active: true, stage: 'HANDSHAKE' }
    };
    renderPairingModalContent();
    const res = await api('/api/pairing/resume', 'POST', { alias });
    if (!res.ok) {
      state.pairingModal.lastMessage = res.data.reason || res.data.error || 'Resume failed';
      state.pairingModal.activeSnapshot = { active: false, stage: 'FAILED' };
      renderPairingModalContent();
    } else {
      state.pairingModal.activeSnapshot = res.data.snapshot;
      renderPairingModalContent();
    }
  }

  async function resetAccount(alias) {
    if (!window.confirm('Reset local session files for ' + alias + ' to UNPROVISIONED?')) return;
    await api('/api/accounts/reset', 'POST', { alias, confirm: true });
    await refreshState();
  }

  async function registerObserver(alias) {
    const dev = window.prompt('Observer device label:', 'official-client-owner');
    if (!dev) return;
    await api('/api/accounts/observer', 'POST', { alias, deviceContext: dev });
    await refreshState();
  }

  async function inspectEvidence(runId) {
    const res = await api('/api/evidence/' + encodeURIComponent(runId), 'GET');
    $('evidence-modal').classList.remove('hidden');
    $('evidence-json').textContent = JSON.stringify(res.data, null, 2);
  }

  function showDashboard() {
    $('auth-view').classList.add('hidden');
    $('app-view').classList.remove('hidden');
    void refreshState();
    connectSse();
  }

  function showLogin() {
    if (state.eventSource) {
      state.eventSource.close();
      state.eventSource = null;
    }
    state.sseConnected = false;
    $('app-view').classList.add('hidden');
    $('auth-view').classList.remove('hidden');
  }

  function bindEvents() {
    $('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthError('');
      const password = $('auth-password').value;
      const res = await api('/api/auth/login', 'POST', { password });
      if (res.ok) {
        $('auth-password').value = '';
        showDashboard();
      } else {
        setAuthError(res.data.error || ('Login denied (' + res.status + ')'));
      }
    });

    $('btn-logout').addEventListener('click', async () => {
      await api('/api/auth/logout', 'POST', {});
      showLogin();
    });

    $('btn-refresh').addEventListener('click', () => refreshState());

    $('btn-kill').addEventListener('click', async () => {
      await api('/api/emergency-stop', 'POST', { reason: 'web-control-center-halt' });
      await refreshState();
    });

    $('btn-rearm').addEventListener('click', async () => {
      const reason = window.prompt('Explicit owner rearm rationale:', 'owner-verified-safe');
      if (!reason) return;
      await api('/api/rearm', 'POST', { operator: 'web-owner', reason });
      await refreshState();
    });

    $('btn-run-mock').addEventListener('click', async () => {
      const scenarioId = $('scenario-select').value;
      await api('/api/tests/run', 'POST', { scenarioId, mode: 'mock' });
      await refreshState();
    });

    $('btn-compare-mock').addEventListener('click', async () => {
      const scenarioId = $('scenario-select').value;
      await api('/api/tests/compare', 'POST', { scenarioId, mode: 'mock' });
      await refreshState();
    });

    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.getAttribute('data-filter') || 'ALL';
        renderFeed();
      });
    });

    $('btn-clear-feed').addEventListener('click', () => {
      state.events = [];
      renderFeed();
    });

    $('modal-code-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.pairingModal) return;
      const digits = $('modal-phone-input').value.trim();
      const customCode = $('modal-custom-code').value.trim() || undefined;
      await beginPairing(state.pairingModal.alias, 'code', digits, customCode);
    });

    $('modal-copy-code').addEventListener('click', async () => {
      const code = $('modal-code-value').textContent || '';
      if (code && navigator.clipboard) {
        await navigator.clipboard.writeText(code);
        $('modal-copy-code').textContent = 'COPIED!';
        setTimeout(() => { $('modal-copy-code').textContent = 'COPY CODE'; }, 1200);
      }
    });

    $('modal-cancel-btn').addEventListener('click', async () => {
      if (!state.pairingModal) return;
      await api('/api/pairing/cancel', 'POST', { alias: state.pairingModal.alias });
    });

    $('modal-close-btn').addEventListener('click', () => {
      state.pairingModal = null;
      renderPairingModalContent();
    });

    $('evidence-close-btn').addEventListener('click', () => {
      $('evidence-modal').classList.add('hidden');
    });
  }

  async function boot() {
    bindEvents();
    const me = await api('/api/auth/me', 'GET');
    if (me.ok && me.data.authenticated) {
      showDashboard();
    } else {
      showLogin();
    }
  }

  void boot();
})();
`;

export function renderControlCenterHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>KAGE // Control Center</title>
  <link rel="stylesheet" href="/assets/style.css">
</head>
<body>
  <section id="auth-view" class="auth-wrap">
    <div class="auth-box">
      <div class="auth-banner">KAGELAB // PRIVATE OWNER GATE</div>
      <h1 class="auth-title">Unlock Control Center</h1>
      <p class="account-meta">Authenticated access required. Pairing codes, QR payloads, and session custody stay isolated on VPS.</p>
      <form id="auth-form">
        <label class="kpi-label" for="auth-password">Owner Passphrase</label>
        <input id="auth-password" class="brutal-input" type="password" autocomplete="current-password" required placeholder="Enter owner password">
        <div id="auth-error" class="alert-box alert-coral hidden"></div>
        <div style="margin-top: 14px;">
          <button class="brutal-btn btn-yellow" style="width:100%;" type="submit">UNLOCK SESSION</button>
        </div>
      </form>
    </div>
  </section>

  <main id="app-view" class="container hidden">
    <header class="topbar">
      <div>
        <h1 class="brand-title">KAGE // CONTROL CENTER</h1>
        <div class="brand-sub">Project KAGE Phase 1.5 · Realtime Lab &amp; Authenticated Pairing Console</div>
      </div>
      <div class="topbar-actions">
        <span id="sse-badge" class="badge badge-yellow"><span class="dot dot-warn"></span><span>CONNECTING</span></span>
        <button id="btn-refresh" class="brutal-btn btn-sky" type="button">REFRESH</button>
        <button id="btn-kill" class="brutal-btn btn-coral" type="button">EMERGENCY STOP</button>
        <button id="btn-rearm" class="brutal-btn btn-mint hidden" type="button">REARM</button>
        <button id="btn-logout" class="brutal-btn" type="button">LOGOUT</button>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Accounts Linked</div>
        <div id="kpi-linked" class="kpi-value">0 / 4</div>
        <div id="kpi-linked-sub" class="kpi-sub">-</div>
      </div>
      <div id="kpi-approval-card" class="kpi-card">
        <div class="kpi-label">Approval Mode</div>
        <div id="kpi-approval" class="kpi-value">DISABLED</div>
        <div id="kpi-approval-sub" class="kpi-sub">-</div>
      </div>
      <div id="kpi-kill-card" class="kpi-card">
        <div class="kpi-label">Kill Switch</div>
        <div id="kpi-kill" class="kpi-value">ARMED</div>
        <div id="kpi-kill-sub" class="kpi-sub">-</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Recorded Runs</div>
        <div id="kpi-runs" class="kpi-value">0</div>
        <div id="kpi-runs-sub" class="kpi-sub">-</div>
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2 class="section-title">Accounts &amp; Engine Custody (wa-01 .. wa-04)</h2>
        <span class="badge badge-lilac">LOCAL ENGINE ISOLATION</span>
      </div>
      <div id="accounts-grid" class="accounts-grid"></div>
    </section>

    <section class="main-grid">
      <div class="brutal-card">
        <div class="section-head">
          <h2 class="section-title">Realtime Activity Stream</h2>
          <div class="filter-row">
            <button class="brutal-btn btn-sm btn-yellow" type="button" data-filter="ALL">ALL</button>
            <button class="brutal-btn btn-sm" type="button" data-filter="PAIRING">PAIRING</button>
            <button class="brutal-btn btn-sm" type="button" data-filter="LIFECYCLE">LIFECYCLE</button>
            <button class="brutal-btn btn-sm" type="button" data-filter="RUNS">RUNS</button>
            <button class="brutal-btn btn-sm" type="button" data-filter="POLICY">POLICY</button>
            <button id="btn-clear-feed" class="brutal-btn btn-sm btn-coral" type="button">CLEAR</button>
          </div>
        </div>
        <div id="feed-list" class="feed-list"></div>
      </div>

      <div class="brutal-card">
        <div class="section-head">
          <h2 class="section-title">Policy &amp; Build Identity</h2>
          <span class="badge badge-sky">SANITIZED VIEW</span>
        </div>
        <pre id="policy-json" class="json-box">{}</pre>
      </div>
    </section>

    <section class="brutal-card">
      <div class="section-head">
        <h2 class="section-title">Offline Lab Runner &amp; Evidence Inspector</h2>
        <span class="badge badge-mint">MOCK / OFFLINE SAFE</span>
      </div>
      <div class="runner-row">
        <select id="scenario-select" class="brutal-select">
          <option value="MSG-TEXT-001">MSG-TEXT-001 — Basic Text Payload</option>
          <option value="MSG-POLL-001">MSG-POLL-001 — Poll Creation</option>
          <option value="RICH-NF-001">RICH-NF-001 — Native Flow Buttons</option>
          <option value="LIFE-HEALTH-001">LIFE-HEALTH-001 — Health Ping</option>
        </select>
        <button id="btn-run-mock" class="brutal-btn btn-yellow" type="button">RUN MOCK</button>
        <button id="btn-compare-mock" class="brutal-btn btn-lilac" type="button">COMPARE 3 ENGINES</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Run ID</th>
              <th>Scenario</th>
              <th>Mode / Engine</th>
              <th>Status</th>
              <th>Duration</th>
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody id="runs-tbody"></tbody>
        </table>
      </div>
    </section>
  </main>

  <div id="pairing-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-head">
        <h3 id="modal-title" class="section-title">PAIRING</h3>
        <button id="modal-close-btn" class="brutal-btn btn-sm" type="button">CLOSE</button>
      </div>
      <div id="modal-stages" class="stage-steps"></div>
      <div id="modal-status-msg" class="alert-box alert-sky">Waiting...</div>

      <form id="modal-code-form" class="hidden" style="margin-top: 12px;">
        <label class="kpi-label" for="modal-phone-input">E.164 Digits (no '+')</label>
        <input id="modal-phone-input" class="brutal-input" type="tel" inputmode="numeric" placeholder="6281234567890" required>
        <label class="kpi-label" for="modal-custom-code" style="display:block; margin-top: 10px;">Optional 8-char Custom Code</label>
        <input id="modal-custom-code" class="brutal-input" type="text" maxlength="10" placeholder="KAGE0001">
        <div style="margin-top: 12px;">
          <button class="brutal-btn btn-yellow" style="width:100%;" type="submit">REQUEST PAIRING CODE</button>
        </div>
      </form>

      <div id="modal-code-display" class="hidden">
        <div id="modal-code-value" class="pairing-code-big">---- ----</div>
        <button id="modal-copy-code" class="brutal-btn btn-mint" style="width:100%;" type="button">COPY CODE</button>
      </div>

      <div id="modal-qr-display" class="qr-frame hidden"></div>

      <div style="margin-top: 14px; display:flex; justify-content:flex-end;">
        <button id="modal-cancel-btn" class="brutal-btn btn-coral" type="button">CANCEL PAIRING</button>
      </div>
    </div>
  </div>

  <div id="evidence-modal" class="modal-backdrop hidden">
    <div class="modal-card">
      <div class="section-head">
        <h3 class="section-title">Sanitized Run Evidence</h3>
        <button id="evidence-close-btn" class="brutal-btn btn-sm" type="button">CLOSE</button>
      </div>
      <pre id="evidence-json" class="json-box">{}</pre>
    </div>
  </div>

  <script src="/assets/app.js"></script>
</body>
</html>
`;
}
