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

.live-section {
  margin-bottom: 18px;
}
.live-workers-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}
.live-worker-box {
  border: var(--border);
  background: #FAF8F0;
  padding: 12px;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.live-controls-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}
.live-exec-row {
  display: grid;
  grid-template-columns: 120px 150px 1fr auto auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}
.proto-modal-card {
  max-width: 760px;
}

@media (max-width: 960px) {
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .accounts-grid { grid-template-columns: 1fr; }
  .live-workers-grid { grid-template-columns: 1fr; }
  .main-grid { grid-template-columns: 1fr; }
  .runner-row, .live-controls-row, .live-exec-row { grid-template-columns: 1fr; }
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
    pairingModal: null,
    discoveredGroups: []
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

  function setLiveBanner(msg, isErr) {
    const box = $('live-status-banner');
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.className = isErr ? 'alert-box alert-coral' : 'alert-box alert-mint';
    box.textContent = msg;
  }

  function renderLiveLab() {
    const snap = state.snapshot;
    if (!snap || !snap.liveLab) return;
    const live = snap.liveLab;
    const man = snap.approvalManifest || {};
    const isLiveApproved = man.mode === 'live_approved';

    $('btn-live-approval').textContent = isLiveApproved ? 'REVOKE LIVE APPROVAL' : 'ENABLE LIVE (4H)';
    $('btn-live-approval').className = isLiveApproved ? 'brutal-btn btn-coral btn-sm' : 'brutal-btn btn-mint btn-sm';

    const targets = live.targets || {};
    const groupTarget = targets['test-group-01'];
    const groupBadge = $('live-group-badge');
    if (groupTarget && groupTarget.configured) {
      groupBadge.className = 'badge badge-mint';
      groupBadge.textContent = 'GROUP READY: ' + groupTarget.maskedJid;
    } else {
      groupBadge.className = 'badge badge-yellow';
      groupBadge.textContent = 'GROUP NOT SELECTED';
    }

    const obsTarget = targets['wa-04'];
    const obsBadge = $('live-obs-badge');
    if (obsTarget && obsTarget.configured) {
      obsBadge.className = 'badge badge-mint';
      obsBadge.textContent = 'WA-04: ' + obsTarget.maskedJid;
    } else {
      obsBadge.className = 'badge';
      obsBadge.textContent = 'WA-04 TARGET UNSET';
    }

    const workersBox = $('live-workers-grid');
    clearNode(workersBox);
    const usage = live.dailyUsage || {};
    for (const w of live.workers || []) {
      const box = el('div', { className: 'live-worker-box' });
      const top = el('div', { className: 'account-top' });
      top.appendChild(el('div', { className: 'account-alias' }, w.alias + ' · ' + w.engineRole));
      top.appendChild(
        el('span', { className: w.running ? 'badge badge-mint' : 'badge' }, w.running ? 'WORKER LIVE' : 'STOPPED')
      );
      box.appendChild(top);
      const tInfo = targets[w.alias];
      box.appendChild(
        el(
          'div',
          { className: 'account-meta' },
          'JID: ' + (tInfo ? tInfo.maskedJid : 'pending start') + ' | RX: ' + w.rxCount + ' | TX: ' + w.txCount + ' | Quota: ' + (usage[w.alias] || 0) + '/20'
        )
      );
      const btnRow = el('div', { className: 'account-actions' });
      const startOne = el('button', { className: 'brutal-btn btn-mint btn-sm', type: 'button', disabled: w.running }, 'START');
      startOne.addEventListener('click', () => void workerAction('/api/live/workers/start', w.alias));
      const stopOne = el('button', { className: 'brutal-btn btn-coral btn-sm', type: 'button', disabled: !w.running }, 'STOP');
      stopOne.addEventListener('click', () => void workerAction('/api/live/workers/stop', w.alias));
      btnRow.appendChild(startOne);
      btnRow.appendChild(stopOne);
      box.appendChild(btnRow);
      workersBox.appendChild(box);
    }

    const sel = $('live-group-select');
    const prevVal = sel.value;
    clearNode(sel);
    if (state.discoveredGroups.length === 0) {
      sel.appendChild(el('option', { value: '' }, '-- Click SCAN GROUPS to list WhatsApp groups --'));
    } else {
      for (const g of state.discoveredGroups) {
        const opt = el(
          'option',
          { value: g.groupJid },
          g.subject + ' (' + g.participantCount + ' members, ' + g.labMemberOverlapCount + ' lab overlap)' + (g.isSelected ? ' [SELECTED]' : '')
        );
        sel.appendChild(opt);
      }
      if (prevVal) sel.value = prevVal;
    }

    renderProtoTable(live.correlations || []);
    renderManualReviews(live.manualReviews || []);
    renderScorecard(live.featureScorecard || []);
  }

  function renderScorecard(scorecard) {
    const tbody = $('scorecard-tbody');
    clearNode(tbody);
    if (!scorecard || scorecard.length === 0) {
      const tr = el('tr');
      tr.appendChild(el('td', { colspan: '5' }, 'No live group feature scorecard rows yet.'));
      tbody.appendChild(tr);
      return;
    }
    for (const row of scorecard) {
      const tr = el('tr');
      tr.appendChild(el('td', null, row.scenarioId + ' (' + row.featureId + ')'));
      const stCls = row.lastStatus === 'SUCCEEDED' || row.lastStatus === 'WAITING_MANUAL_REVIEW' ? 'badge badge-mint' : row.lastStatus === 'UNTESTED' ? 'badge' : 'badge badge-coral';
      const stTd = el('td');
      stTd.appendChild(el('span', { className: stCls }, row.lastStatus + (row.lastEngine !== '-' ? ' / ' + row.lastEngine : '')));
      tr.appendChild(stTd);
      tr.appendChild(el('td', null, row.crossEnginePeers + ' peers / ' + row.wireParity));
      tr.appendChild(el('td', null, (row.wireTags && row.wireTags.length) ? ('[' + row.wireTags.join(',') + ']') : '-'));
      tr.appendChild(el('td', null, row.wa04ReviewStatus || '-'));
      tbody.appendChild(tr);
    }
  }

  function renderProtoTable(correlations) {
    const tbody = $('proto-tbody');
    clearNode(tbody);
    if (!correlations || correlations.length === 0) {
      const tr = el('tr');
      tr.appendChild(el('td', { colspan: '7' }, 'No live cross-engine detections yet. Start workers and execute a live scenario.'));
      tbody.appendChild(tr);
      return;
    }
    for (const c of correlations) {
      const tr = el('tr');
      tr.appendChild(el('td', null, c.messageId ? c.messageId.slice(0, 14) : '-'));
      tr.appendChild(el('td', null, c.senderAlias + ' -> ' + c.targetAlias + ' (' + c.scenarioId + ')'));
      const firstObs = c.observations && c.observations[0] ? c.observations[0].inspection : null;
      tr.appendChild(el('td', null, firstObs ? firstObs.primaryType : 'pending'));
      const tagStr = c.diff && c.diff.discoveredWireTags ? c.diff.discoveredWireTags.join(',') : '-';
      tr.appendChild(el('td', null, (firstObs ? firstObs.encodedBytes + 'B' : '-') + ' / tags:[' + (tagStr || '-') + ']'));
      const obsList = (c.observations || []).map((o) => o.alias + '(' + o.inspection.encodedBytes + 'B)').join(', ');
      tr.appendChild(el('td', null, obsList || 'awaiting rx'));
      const ackStr = (c.acks || []).slice(-3).map((a) => a.alias + ':' + a.status).join(', ');
      tr.appendChild(el('td', null, ackStr || '-'));

      const tdAct = el('td');
      const pClass = c.diff && c.diff.parity === 'MATCH' ? 'badge badge-mint' : c.diff && c.diff.parity === 'DIFF' ? 'badge badge-coral' : 'badge badge-yellow';
      tdAct.appendChild(el('span', { className: pClass }, (c.diff && c.diff.parity) || 'SINGLE'));
      tdAct.appendChild(document.createTextNode(' '));
      const inspectBtn = el('button', { className: 'brutal-btn btn-sky btn-sm', type: 'button' }, 'INSPECT PROTO');
      inspectBtn.addEventListener('click', () => {
        $('evidence-modal').classList.remove('hidden');
        $('evidence-json').textContent = JSON.stringify(c, null, 2);
      });
      tdAct.appendChild(inspectBtn);
      tr.appendChild(tdAct);
      tbody.appendChild(tr);
    }
  }

  function renderManualReviews(reviews) {
    const box = $('manual-reviews-list');
    clearNode(box);
    box.appendChild(
      el(
        'div',
        { className: 'alert-box', style: 'margin-bottom:8px;padding:8px 10px;background:var(--bg-soft);' },
        'Tip Anti-Capek: Langsung react emoji di chat WA grup Testing — 👍 / ✅ = PASS, ⚠️ = PARTIAL, ❌ / 👎 = FAIL — atau centang beberapa tiket di bawah lalu klik Bulk!'
      )
    );

    if (!reviews || reviews.length === 0) {
      box.appendChild(el('div', { className: 'account-meta' }, 'Belum ada antrean review manual wa-04.'));
      return;
    }

    const pending = reviews.filter((r) => r.status === 'PENDING_OWNER_OBSERVATION');
    const selectedIds = new Set();

    if (pending.length > 0) {
      const bar = el('div', { className: 'live-controls-row', style: 'margin-bottom:8px;flex-wrap:wrap;gap:6px;' });
      const selAllChk = el('input', { type: 'checkbox' });
      const selAllLbl = el('label', { className: 'badge', style: 'cursor:pointer;' });
      selAllLbl.appendChild(selAllChk);
      selAllLbl.appendChild(el('span', null, ' Pilih Semua Pending (' + pending.length + ')'));

      const bulkPlat = el('select', { className: 'brutal-select', style: 'width:auto;padding:5px;' });
      for (const p of ['Android Official WA', 'iOS Official WA', 'WA Web']) {
        bulkPlat.appendChild(el('option', { value: p }, p));
      }
      const bulkNotes = el('input', {
        className: 'brutal-input',
        type: 'text',
        maxlength: '200',
        placeholder: 'Catatan opsional (tanpa popup)',
        style: 'max-width:220px;padding:5px;'
      });

      bar.appendChild(selAllLbl);
      bar.appendChild(bulkPlat);
      bar.appendChild(bulkNotes);

      const applyBulk = async (outcome) => {
        const ids = Array.from(selectedIds);
        if (ids.length === 0) return;
        await api('/api/live/reviews/bulk', 'POST', {
          ticketIds: ids,
          observedOutcome: outcome,
          clientPlatform: bulkPlat.value,
          notes: bulkNotes.value || ''
        });
        await refreshState();
      };

      for (const outcome of ['PASS', 'PARTIAL', 'FAIL']) {
        const cls = outcome === 'PASS' ? 'btn-mint' : outcome === 'FAIL' ? 'btn-coral' : 'btn-yellow';
        const bBtn = el('button', { className: 'brutal-btn btn-sm ' + cls, type: 'button' }, 'BULK ' + outcome);
        bBtn.addEventListener('click', () => void applyBulk(outcome));
        bar.appendChild(bBtn);
      }

      selAllChk.addEventListener('change', () => {
        const cbs = box.querySelectorAll('input[data-ticket-chk="1"]');
        for (const cb of cbs) {
          cb.checked = selAllChk.checked;
          const tid = cb.getAttribute('data-tid');
          if (tid) {
            if (selAllChk.checked) selectedIds.add(tid);
            else selectedIds.delete(tid);
          }
        }
      });
      box.appendChild(bar);
    }

    for (const r of reviews.slice(0, 25)) {
      const card = el('div', { className: 'feed-item' });
      const top = el('div', { className: 'feed-item-top' });
      const titleWrap = el('span', { style: 'display:flex;align-items:center;gap:6px;' });
      if (r.status === 'PENDING_OWNER_OBSERVATION') {
        const chk = el('input', { type: 'checkbox', 'data-ticket-chk': '1', 'data-tid': r.ticket_id });
        chk.addEventListener('change', () => {
          if (chk.checked) selectedIds.add(r.ticket_id);
          else selectedIds.delete(r.ticket_id);
        });
        titleWrap.appendChild(chk);
      }
      const timeStr = r.created_at ? new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      titleWrap.appendChild(
        el('strong', null, (r.title || r.case_id) + ' [' + r.case_id + ' · ' + (r.engine_role || '-') + ' · ' + timeStr + ']')
      );
      top.appendChild(titleWrap);
      top.appendChild(el('span', { className: r.status === 'PENDING_OWNER_OBSERVATION' ? 'badge badge-yellow' : 'badge badge-mint' }, r.status));
      card.appendChild(top);

      if (r.lookFor) {
        card.appendChild(el('div', { className: 'account-meta' }, 'Cari di WA: ' + r.lookFor));
      }
      if (r.expectedVisual) {
        card.appendChild(el('div', { className: 'account-meta' }, 'Cek visual: ' + r.expectedVisual));
      }

      if (r.status === 'PENDING_OWNER_OBSERVATION') {
        const row = el('div', { className: 'account-actions' });
        const platSel = el('select', { className: 'brutal-select', style: 'width:auto;padding:5px;' });
        for (const p of ['Android Official WA', 'iOS Official WA', 'WA Web']) {
          platSel.appendChild(el('option', { value: p }, p));
        }
        row.appendChild(platSel);
        for (const outcome of ['PASS', 'PARTIAL', 'FAIL']) {
          const btnClass = outcome === 'PASS' ? 'btn-mint' : outcome === 'FAIL' ? 'btn-coral' : 'btn-yellow';
          const btn = el('button', { className: 'brutal-btn btn-sm ' + btnClass, type: 'button' }, outcome);
          btn.addEventListener('click', async () => {
            await api('/api/live/reviews/submit', 'POST', {
              ticketId: r.ticket_id,
              observedOutcome: outcome,
              clientPlatform: platSel.value,
              notes: ''
            });
            await refreshState();
          });
          row.appendChild(btn);
        }
        card.appendChild(row);
      } else {
        card.appendChild(el('div', { className: 'account-meta' }, 'Outcome: ' + r.observed_outcome + ' on ' + (r.client_platform || '-') + (r.notes ? ' — ' + r.notes : '')));
      }
      box.appendChild(card);
    }
  }

  function renderAll() {
    renderKpis();
    renderAccounts();
    renderLiveLab();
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
        } else if (ev.category === 'runs' || ev.category === 'policy' || ev.category === 'proto' || ev.type === 'pairing.connected' || ev.type.startsWith('live.')) {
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

  async function workerAction(endpoint, alias) {
    setLiveBanner('Processing ' + endpoint + ' (' + alias + ')...', false);
    const res = await api(endpoint, 'POST', { alias });
    if (!res.ok) {
      setLiveBanner(res.data.error || ('Worker error ' + res.status), true);
    } else if (res.data.results) {
      const errs = res.data.results.filter((r) => !r.ok).map((r) => r.alias + ': ' + r.error);
      setLiveBanner(errs.length ? ('Worker partial issues: ' + errs.join('; ')) : 'All 3 live workers connected & listening!', errs.length > 0);
    } else {
      setLiveBanner('Worker ' + alias + ' updated.', false);
    }
    await refreshState();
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

    $('btn-live-approval').addEventListener('click', async () => {
      const man = state.snapshot && state.snapshot.approvalManifest;
      const action = man && man.mode === 'live_approved' ? 'revoke' : 'enable_4h';
      const res = await api('/api/live/approval', 'POST', { action });
      setLiveBanner(res.ok ? ('Live approval updated (' + action + ')') : (res.data.error || 'Error'), !res.ok);
      await refreshState();
    });

    $('btn-start-all-workers').addEventListener('click', () => void workerAction('/api/live/workers/start', 'all'));
    $('btn-stop-all-workers').addEventListener('click', () => void workerAction('/api/live/workers/stop', 'all'));

    $('btn-scan-groups').addEventListener('click', async () => {
      const res = await api('/api/live/groups', 'GET');
      if (!res.ok) {
        setLiveBanner(res.data.error || 'Scan groups failed', true);
        return;
      }
      state.discoveredGroups = res.data.groups || [];
      setLiveBanner('Discovered ' + state.discoveredGroups.length + ' WhatsApp groups.', false);
      renderLiveLab();
    });

    $('btn-select-group').addEventListener('click', async () => {
      const groupJid = $('live-group-select').value;
      if (!groupJid) {
        setLiveBanner('Select a WhatsApp group first after scanning.', true);
        return;
      }
      const res = await api('/api/live/groups/select', 'POST', { groupJid });
      setLiveBanner(res.ok ? ('Selected group ' + res.data.maskedJid) : (res.data.error || 'Error'), !res.ok);
      await refreshState();
    });

    $('btn-save-obs-phone').addEventListener('click', async () => {
      const phoneDigits = $('live-obs-phone').value.trim();
      const res = await api('/api/live/targets/observer', 'POST', { phoneDigits });
      setLiveBanner(res.ok ? ('Saved wa-04 target ' + res.data.maskedJid) : (res.data.error || 'Error'), !res.ok);
      if (res.ok) $('live-obs-phone').value = '';
      await refreshState();
    });

    $('btn-create-lab-group').addEventListener('click', async () => {
      const subject = $('live-new-group-subject').value.trim() || 'KAGE Lab Protobuf Test';
      const res = await api('/api/live/groups/create', 'POST', { subject, includeObserver: true });
      setLiveBanner(res.ok ? ('Created closed lab group ' + res.data.maskedJid + ' (' + res.data.participantCount + ' members)') : (res.data.error || 'Create group failed'), !res.ok);
      await refreshState();
    });

    $('btn-live-send').addEventListener('click', async () => {
      const payload = {
        scenarioId: $('live-scenario-select').value,
        from: $('live-from-select').value,
        to: $('live-to-select').value,
        sendPresenceFirst: $('live-presence-chk').checked
      };
      setLiveBanner('Executing live ' + payload.scenarioId + ' from ' + payload.from + ' -> ' + payload.to + '...', false);
      const res = await api('/api/live/execute', 'POST', payload);
      if (!res.ok) {
        setLiveBanner(res.data.error || ('Execute failed ' + res.status), true);
      } else {
        setLiveBanner('Live run ' + res.data.run.runId + ': ' + res.data.run.status, false);
      }
      await refreshState();
    });

    $('btn-live-compare').addEventListener('click', async () => {
      const payload = {
        scenarioId: $('live-scenario-select').value,
        to: $('live-to-select').value,
        sendPresenceFirst: $('live-presence-chk').checked
      };
      setLiveBanner('Comparing 3 connected engines live for ' + payload.scenarioId + ' -> ' + payload.to + '...', false);
      const res = await api('/api/live/compare', 'POST', payload);
      setLiveBanner(res.ok ? ('Completed 3-engine live comparison (' + (res.data.results || []).length + ' runs)') : (res.data.error || 'Compare failed'), !res.ok);
      await refreshState();
    });

    $('btn-live-wave').addEventListener('click', async () => {
      setLiveBanner('Running ZoBaileys Feature Expansion Wave into test-group-01 (takes ~1-2 min respecting 10s per-account cooldown)...', false);
      const res = await api('/api/live/wave', 'POST', {});
      setLiveBanner(
        res.ok
          ? ('Wave complete: ' + (res.data.results || []).length + ' group tests executed' + (res.data.haltedReason ? ' (halted: ' + res.data.haltedReason + ')' : ''))
          : (res.data.error || 'Wave failed'),
        !res.ok || Boolean(res.data.haltedReason)
      );
      await refreshState();
    });

    $('live-unlock-targets').addEventListener('change', (e) => {
      const unlocked = Boolean(e.target.checked);
      const toSel = $('live-to-select');
      if (!unlocked) toSel.value = 'test-group-01';
      for (const opt of toSel.options) {
        if (opt.value !== 'test-group-01') opt.disabled = !unlocked;
      }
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

    <section class="brutal-card live-section">
      <div class="section-head">
        <h2 class="section-title">Live Multi-Account Lab &amp; Shared Group (test-group-01)</h2>
        <div class="filter-row">
          <span id="live-group-badge" class="badge badge-yellow">GROUP NOT SELECTED</span>
          <span id="live-obs-badge" class="badge">WA-04 TARGET UNSET</span>
          <button id="btn-live-approval" class="brutal-btn btn-mint btn-sm" type="button">ENABLE LIVE (4H)</button>
          <button id="btn-start-all-workers" class="brutal-btn btn-yellow btn-sm" type="button">START ALL 3 WORKERS</button>
          <button id="btn-stop-all-workers" class="brutal-btn btn-coral btn-sm" type="button">STOP ALL</button>
        </div>
      </div>
      <div id="live-status-banner" class="alert-box hidden"></div>
      <div id="live-workers-grid" class="live-workers-grid"></div>

      <div class="live-controls-row">
        <select id="live-group-select" class="brutal-select">
          <option value="">-- Click SCAN GROUPS to list WhatsApp groups --</option>
        </select>
        <input id="live-new-group-subject" class="brutal-input" type="text" maxlength="64" value="KAGE Lab Protobuf Test" placeholder="New closed lab group title">
        <button id="btn-scan-groups" class="brutal-btn btn-sky btn-sm" type="button">SCAN GROUPS</button>
        <button id="btn-select-group" class="brutal-btn btn-mint btn-sm" type="button">SELECT GROUP</button>
      </div>

      <div class="live-controls-row">
        <input id="live-obs-phone" class="brutal-input" type="tel" inputmode="numeric" placeholder="Optional wa-04 E.164 digits (e.g. 62812...)">
        <div class="account-meta">Closed lab group adds only connected lab accounts + wa-04 observer (no external numbers).</div>
        <button id="btn-save-obs-phone" class="brutal-btn btn-sky btn-sm" type="button">SAVE WA-04</button>
        <button id="btn-create-lab-group" class="brutal-btn btn-yellow btn-sm" type="button">CREATE LAB GROUP</button>
      </div>

      <div class="section-head" style="margin-top: 12px;">
        <h3 class="section-title">Live Cross-Account Scenario Runner</h3>
        <div class="filter-row">
          <span class="badge badge-mint">ALL TESTS ROUTED TO SELECTED GROUP</span>
          <label class="badge"><input id="live-presence-chk" type="checkbox"> <span>Typing presence</span></label>
          <label class="badge"><input id="live-unlock-targets" type="checkbox"> <span>Unlock DM targets</span></label>
        </div>
      </div>
      <div class="live-exec-row">
        <select id="live-from-select" class="brutal-select">
          <option value="wa-01">wa-01 (candidate)</option>
          <option value="wa-02">wa-02 (stable)</option>
          <option value="wa-03">wa-03 (upstream)</option>
        </select>
        <select id="live-to-select" class="brutal-select">
          <option value="test-group-01">test-group-01 (Selected Group)</option>
          <option value="wa-02" disabled>wa-02 (DM locked)</option>
          <option value="wa-01" disabled>wa-01 (DM locked)</option>
          <option value="wa-03" disabled>wa-03 (DM locked)</option>
          <option value="wa-04" disabled>wa-04 (DM locked)</option>
        </select>
        <select id="live-scenario-select" class="brutal-select">
          <option value="MSG-TEXT-001">MSG-TEXT-001 — Basic Text Payload</option>
          <option value="MSG-MENTION-001">MSG-MENTION-001 — Group @Mention Parity</option>
          <option value="MSG-QUOTE-001">MSG-QUOTE-001 — Quote / Reply Latest</option>
          <option value="MSG-REACT-001">MSG-REACT-001 — Reaction (🧪)</option>
          <option value="MSG-EDIT-001">MSG-EDIT-001 — Edit Own Latest Message</option>
          <option value="MSG-DELETE-001">MSG-DELETE-001 — Delete Own Latest Message</option>
          <option value="MSG-POLL-001">MSG-POLL-001 — Single Poll (+ wa-04 Review)</option>
          <option value="MSG-POLL-MULTI-001">MSG-POLL-MULTI-001 — Multi-Select Poll (+ wa-04)</option>
          <option value="MSG-LOCATION-001">MSG-LOCATION-001 — Location Pin (+ wa-04)</option>
          <option value="MSG-CONTACT-001">MSG-CONTACT-001 — Contact vCard (+ wa-04)</option>
          <option value="MSG-EVENT-001">MSG-EVENT-001 — Calendar Event (+ wa-04)</option>
          <option value="MSG-KEEP-001">MSG-KEEP-001 — KeepInChat (+ wa-04)</option>
          <option value="RICH-NF-001">RICH-NF-001 — NativeFlow Reply+URL+Copy (+ wa-04)</option>
          <option value="RICH-LIST-001">RICH-LIST-001 — NativeFlow List Menu (+ wa-04)</option>
          <option value="RICH-CAROUSEL-001">RICH-CAROUSEL-001 — Interactive Carousel (+ wa-04)</option>
          <option value="RICH-AI-001">RICH-AI-001 — AI Rich Response (+ wa-04)</option>
          <option value="BIZ-ORDER-001">BIZ-ORDER-001 — Order Display Inquiry (+ wa-04)</option>
          <option value="MED-IMAGE-001">MED-IMAGE-001 — 1x1 PNG Image + Caption (+ wa-04)</option>
          <option value="MED-DOC-001">MED-DOC-001 — Text Document Upload (+ wa-04)</option>
          <option value="MSG-PIN-001">MSG-PIN-001 — Pin Message in Chat (+ wa-04)</option>
          <option value="MSG-RICH-CARD-001">MSG-RICH-CARD-001 — Rich Link Card + Mentions (+ wa-04)</option>
          <option value="MED-PTT-001">MED-PTT-001 — Voice Note PTT Waveform (+ wa-04)</option>
          <option value="MED-STICKER-001">MED-STICKER-001 — WebP Sticker v4 (+ wa-04)</option>
          <option value="MED-VIEWONCE-001">MED-VIEWONCE-001 — View-Once Photo v4 (+ wa-04)</option>
          <option value="MED-ALBUM-001">MED-ALBUM-001 — Grouped Media Album v4 (+ wa-04)</option>
          <option value="RICH-CTA-CALL-001">RICH-CTA-CALL-001 — CTA Call &amp; Location v4 (+ wa-04)</option>
          <option value="GRP-META-001">GRP-META-001 — Group Metadata Query</option>
          <option value="LIFE-HEALTH-001">LIFE-HEALTH-001 — Socket Health Ping</option>
        </select>
        <button id="btn-live-send" class="brutal-btn btn-yellow" type="button">SEND TO GROUP</button>
        <button id="btn-live-compare" class="brutal-btn btn-lilac" type="button">COMPARE 3 ENGINES</button>
      </div>
      <div style="margin-bottom: 12px;">
        <button id="btn-live-wave" class="brutal-btn btn-mint" type="button">RUN FEATURE EXPANSION WAVE -&gt; GROUP</button>
      </div>
    </section>

    <section class="brutal-card live-section">
      <div class="section-head">
        <h2 class="section-title">ZoBaileys Feature Expansion Scorecard (test-group-01)</h2>
        <span class="badge badge-yellow">CANDIDATE · STABLE · UPSTREAM PARITY</span>
      </div>
      <div class="table-wrap" style="max-height:260px;overflow-y:auto;">
        <table>
          <thead>
            <tr>
              <th>Scenario / Feature ID</th>
              <th>L5 Server Status</th>
              <th>L6 Cross-Engine</th>
              <th>Wire Tags</th>
              <th>L7 wa-04 Render</th>
            </tr>
          </thead>
          <tbody id="scorecard-tbody"></tbody>
        </table>
      </div>
    </section>

    <section class="brutal-card live-section">
      <div class="section-head">
        <h2 class="section-title">Live Protobuf &amp; Wire Inspector (ZPIL)</h2>
        <span class="badge badge-lilac">STRUCTURAL ONLY · NO RAW TEXT STORED</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Message ID</th>
              <th>Route / Scenario</th>
              <th>Primary Proto</th>
              <th>Wire Bytes / Tags</th>
              <th>Engine Detections</th>
              <th>Receipts</th>
              <th>Parity / Inspect</th>
            </tr>
          </thead>
          <tbody id="proto-tbody"></tbody>
        </table>
      </div>
      <div style="margin-top: 14px;">
        <div class="section-head">
          <h3 class="section-title">Observer Visual Review Queue (wa-04)</h3>
          <span class="badge badge-sky">HUMAN VERIFICATION</span>
        </div>
        <div id="manual-reviews-list" class="feed-list" style="height:auto;max-height:420px;"></div>
      </div>
    </section>

    <section class="main-grid">
      <div class="brutal-card">
        <div class="section-head">
          <h2 class="section-title">Realtime Activity Stream</h2>
          <div class="filter-row">
            <button class="brutal-btn btn-sm btn-yellow" type="button" data-filter="ALL">ALL</button>
            <button class="brutal-btn btn-sm" type="button" data-filter="PROTO">PROTO</button>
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
    <div class="modal-card proto-modal-card">
      <div class="section-head">
        <h3 class="section-title">Sanitized Evidence / Protobuf Wire Tree</h3>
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
