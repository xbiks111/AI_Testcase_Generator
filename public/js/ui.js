'use strict';

const UI = {
  esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  toast(message, type = 'info') {
    const wrap = document.getElementById('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.3s';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 320);
    }, 3200);
  },

  modal({ title, body, footer = '', size = '' }) {
    const backdrop = document.getElementById('modalBackdrop');
    const box = document.getElementById('modalBox');
    box.className = `modal ${size}`;
    box.innerHTML = `
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="modal-close" id="modalClose">&times;</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    `;
    backdrop.classList.add('show');
    const close = () => backdrop.classList.remove('show');
    document.getElementById('modalClose').addEventListener('click', close);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    return { close, backdrop, box };
  },

  badge(status) {
    const map = {
      'Passed': 'green', 'Failed': 'red', 'Blocked': 'yellow',
      'Not Executed': 'gray', 'New': 'blue', 'Open': 'blue',
      'In Progress': 'yellow', 'Fixed': 'purple', 'Verified': 'cyan',
      'Closed': 'gray', 'Rejected': 'red', 'Deferred': 'gray',
      'High': 'red', 'Medium': 'yellow', 'Low': 'green',
      'Critical': 'red', 'Positive': 'green', 'Negative': 'red',
      'User Story': 'indigo', 'BRD': 'blue', 'PRD': 'purple', 'System Specification': 'cyan'
    };
    const cls = map[status] || 'gray';
    return `<span class="badge badge-${cls}">${UI.esc(status)}</span>`;
  },

  severityBadge(sev) {
    const map = { 'Critical': 'red', 'High': 'red', 'Medium': 'yellow', 'Low': 'green' };
    return `<span class="badge badge-${map[sev] || 'gray'}">${UI.esc(sev)}</span>`;
  },

  typeBadge(type) {
    return type === 'Positive'
      ? '<span class="badge badge-green">+ Positive</span>'
      : '<span class="badge badge-red">- Negative</span>';
  },

  statusClass(status) {
    const dot = { 'Passed': 'var(--success)', 'Failed': 'var(--danger)', 'Blocked': 'var(--warning)', 'Not Executed': 'var(--text-3)' };
    return `<span class="dot" style="background:${dot[status] || 'var(--text-3)'}"></span>${UI.esc(status)}`;
  },

  progress(value, colorClass = '') {
    const v = Math.max(0, Math.min(100, value));
    return `<div class="progress"><div class="${colorClass}" style="width:${v}%"></div></div>`;
  },

  empty(title, subtitle = '') {
    return `<div class="empty-state"><div class="ico">&#128203;</div><h3>${UI.esc(title)}</h3>${subtitle ? `<p>${UI.esc(subtitle)}</p>` : ''}</div>`;
  },

  loading() {
    return `<div class="empty-state"><div class="ico">&#8987;</div><h3>Loading...</h3></div>`;
  },

  confirmDialog(title, message, onConfirm) {
    const { close } = UI.modal({
      title,
      body: `<p style="font-size:13.5px;color:var(--text-2)">${message}</p>`,
      footer: `
        <button class="btn" id="cnfNo">Cancel</button>
        <button class="btn btn-danger" id="cnfYes">Delete</button>
      `
    });
    document.getElementById('cnfNo').addEventListener('click', close);
    document.getElementById('cnfYes').addEventListener('click', () => { close(); onConfirm(); });
  }
};
