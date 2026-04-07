// ============================================================
// ExamTrack – Core Application Logic
// ============================================================

const TASKS = [
  { id: 'bpsc',      label: 'BPSC Study',     icon: '📚', slot: 'Morning'   },
  { id: 'cgl_math',  label: 'CGL Math',        icon: '🔢', slot: 'Afternoon' },
  { id: 'cgl_reason',label: 'CGL Reasoning',   icon: '🧠', slot: 'Afternoon' },
  { id: 'english',   label: 'English',          icon: '📝', slot: 'Evening'   },
  { id: 'revision',  label: 'Revision',         icon: '🔁', slot: 'Night'     },
];

const BAD_DAY_TASKS = ['bpsc', 'revision']; // minimum tasks on bad day

// ---- Storage helpers ----
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
  getDay: d => store.get(`day_${d}`) || { tasks: {}, hours: {}, badDay: false, journal: { did: '', wrong: '' }, dayType: null, ts: null },
  setDay: (d, v) => store.set(`day_${d}`, v),
};

// ---- Date helpers ----
const fmt = d => d.toISOString().slice(0, 10);
const today = () => fmt(new Date());
const parseDate = s => new Date(s + 'T00:00:00');

function allDays() {
  return Object.keys(localStorage)
    .filter(k => k.startsWith('day_'))
    .map(k => k.slice(4))
    .sort();
}

// ---- Day type calculation ----
function calcDayType(dayData) {
  if (!dayData.ts) return 'missed';
  const total = Object.values(dayData.hours || {}).reduce((a, b) => a + (parseFloat(b) || 0), 0);
  if (dayData.badDay) return total >= 1 ? 'bad' : 'missed';
  if (total < 2) return 'red';
  if (total < 5) return 'yellow';
  return 'green';
}

function dayTypeColor(t) {
  return { green: '#22c55e', yellow: '#eab308', red: '#ef4444', bad: '#8b5cf6', missed: '#374151' }[t] || '#374151';
}
function dayTypeLabel(t) {
  return { green: '🟢 Green Day', yellow: '🟡 Yellow Day', red: '🔴 Red Day', bad: '🟣 Bad Day', missed: '⬛ Missed' }[t] || '—';
}

// ---- Streak calculation ----
function calcStreak() {
  const days = allDays().sort().reverse();
  const td = today();
  let streak = 0;
  let cur = new Date();

  for (let i = 0; i < 365; i++) {
    const d = fmt(cur);
    const data = store.getDay(d);
    const type = d === td ? calcDayType(data) : (data.dayType || calcDayType(data));
    if (type === 'missed') break;
    streak++;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

// ---- App State ----
let currentView = 'today';
let currentDate = today();

// ============================================================
// RENDER ENGINE
// ============================================================

function renderApp() {
  document.getElementById('app').innerHTML = `
    <div class="app-shell">
      ${renderHeader()}
      <div class="view-content" id="view-content">
        ${renderView()}
      </div>
      ${renderNav()}
    </div>
  `;
  attachEvents();
}

function renderHeader() {
  const streak = calcStreak();
  const dayData = store.getDay(currentDate);
  const type = calcDayType(dayData);
  const total = Object.values(dayData.hours || {}).reduce((a, b) => a + (parseFloat(b) || 0), 0);

  return `
    <header class="app-header">
      <div class="header-top">
        <div class="header-brand">
          <span class="brand-mark">ET</span>
          <div>
            <div class="brand-name">ExamTrack</div>
            <div class="brand-sub">BPSC · SSC CGL</div>
          </div>
        </div>
        <div class="header-stats">
          <div class="stat-pill streak">🔥 ${streak} day streak</div>
        </div>
      </div>
      ${currentView === 'today' ? `
      <div class="day-status-bar">
        <div class="day-badge" style="--badge-color:${dayTypeColor(type)}">${dayTypeLabel(type)}</div>
        <div class="total-hours">${total.toFixed(1)}h studied</div>
      </div>` : ''}
    </header>
  `;
}

function renderNav() {
  const items = [
    { id: 'today',   icon: '☀️', label: 'Today'   },
    { id: 'journal', icon: '📔', label: 'Journal'  },
    { id: 'weekly',  icon: '📊', label: 'Weekly'   },
    { id: 'monthly', icon: '📅', label: 'Monthly'  },
  ];
  return `
    <nav class="bottom-nav">
      ${items.map(it => `
        <button class="nav-btn ${currentView === it.id ? 'active' : ''}" data-view="${it.id}">
          <span class="nav-icon">${it.icon}</span>
          <span class="nav-label">${it.label}</span>
        </button>
      `).join('')}
    </nav>
  `;
}

function renderView() {
  if (currentView === 'today')   return renderToday();
  if (currentView === 'journal') return renderJournal();
  if (currentView === 'weekly')  return renderWeekly();
  if (currentView === 'monthly') return renderMonthly();
  return '';
}

// ============================================================
// TODAY VIEW
// ============================================================
function renderToday() {
  const dayData = store.getDay(currentDate);
  const isBadDay = dayData.badDay || false;
  const activeTasks = isBadDay ? TASKS.filter(t => BAD_DAY_TASKS.includes(t.id)) : TASKS;
  const d = parseDate(currentDate);
  const dateStr = d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const isToday = currentDate === today();

  // Missed day warning
  const yd = fmt(new Date(Date.now() - 86400000));
  const ydData = store.getDay(yd);
  const ydType = calcDayType(ydData);
  const showWarning = isToday && ydType === 'missed' && yd !== today();

  return `
    <div class="today-view">
      <div class="date-row">
        <button class="date-nav" id="prevDay">‹</button>
        <div class="date-display">
          <div class="date-main">${dateStr}</div>
          ${!isToday ? `<div class="date-sub">← Viewing past day</div>` : ''}
        </div>
        <button class="date-nav" id="nextDay" ${isToday ? 'disabled' : ''}>›</button>
      </div>

      ${showWarning ? `
      <div class="alert-banner warning">
        ⚠️ Yesterday was a missed day! Don't let it become a habit.
      </div>` : ''}

      <div class="bad-day-row">
        <div class="bad-day-info">
          <div class="bad-day-title">Bad Day Mode</div>
          <div class="bad-day-desc">Reduces to 2 core tasks, streak continues</div>
        </div>
        <button class="toggle-btn ${isBadDay ? 'active' : ''}" id="badDayToggle">
          ${isBadDay ? 'ON' : 'OFF'}
        </button>
      </div>

      <div class="tasks-section">
        <div class="section-title">TASKS ${isBadDay ? '<span class="badge-min">MINIMAL MODE</span>' : ''}</div>
        ${activeTasks.map(t => renderTask(t, dayData)).join('')}
      </div>

      <div class="progress-section">
        ${renderProgressBar(dayData)}
      </div>

      <button class="save-btn" id="saveDay">
        ${isToday ? '✓ Save Today' : '✓ Save Entry'}
      </button>
    </div>
  `;
}

function renderTask(task, dayData) {
  const checked = dayData.tasks[task.id] || false;
  const hours = dayData.hours[task.id] || '';
  return `
    <div class="task-card ${checked ? 'done' : ''}">
      <label class="task-label">
        <input type="checkbox" class="task-check" data-id="${task.id}" ${checked ? 'checked' : ''}>
        <div class="task-check-box"></div>
        <div class="task-info">
          <span class="task-icon">${task.icon}</span>
          <div>
            <div class="task-name">${task.label}</div>
            <div class="task-slot">${task.slot}</div>
          </div>
        </div>
      </label>
      <div class="task-hours">
        <input type="number" class="hours-input" data-id="${task.id}"
          value="${hours}" placeholder="hrs" min="0" max="12" step="0.5">
      </div>
    </div>
  `;
}

function renderProgressBar(dayData) {
  const total = Object.values(dayData.hours || {}).reduce((a, b) => a + (parseFloat(b) || 0), 0);
  const target = 5;
  const pct = Math.min(100, (total / target) * 100);
  const color = total < 2 ? '#ef4444' : total < 5 ? '#eab308' : '#22c55e';

  return `
    <div class="progress-wrap">
      <div class="progress-label">
        <span>Daily Progress</span>
        <span>${total.toFixed(1)}h / ${target}h</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%;background:${color}"></div>
        <div class="progress-marker" style="left:${(2/target)*100}%" title="2h minimum"></div>
      </div>
      <div class="progress-ticks">
        <span>0h</span><span>2h<br><small>min</small></span><span>5h<br><small>goal</small></span>
      </div>
    </div>
  `;
}

// ============================================================
// JOURNAL VIEW
// ============================================================
function renderJournal() {
  const dayData = store.getDay(currentDate);
  const journal = dayData.journal || { did: '', wrong: '' };
  const d = parseDate(currentDate);
  const dateStr = d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const isToday = currentDate === today();

  // Recent entries
  const recent = allDays().slice(-7).reverse();

  return `
    <div class="journal-view">
      <div class="date-row">
        <button class="date-nav" id="prevDay">‹</button>
        <div class="date-display">
          <div class="date-main">${dateStr}</div>
        </div>
        <button class="date-nav" id="nextDay" ${isToday ? 'disabled' : ''}>›</button>
      </div>

      <div class="journal-entry">
        <div class="journal-field">
          <label class="journal-label">✅ What I did today</label>
          <textarea class="journal-textarea" id="j-did" placeholder="Studied NCERT chapter 3, solved 20 math problems...">${journal.did}</textarea>
        </div>
        <div class="journal-field">
          <label class="journal-label">❌ What went wrong</label>
          <textarea class="journal-textarea" id="j-wrong" placeholder="Got distracted after lunch, skipped revision...">${journal.wrong}</textarea>
        </div>
        <button class="save-btn" id="saveJournal">✓ Save Journal</button>
      </div>

      <div class="recent-entries">
        <div class="section-title">RECENT ENTRIES</div>
        ${recent.map(d => {
          const data = store.getDay(d);
          const j = data.journal || {};
          if (!j.did && !j.wrong) return '';
          const type = data.dayType || calcDayType(data);
          return `
            <div class="entry-card">
              <div class="entry-header">
                <span class="entry-date">${parseDate(d).toLocaleDateString('en-IN', {day:'numeric',month:'short'})}</span>
                <span class="entry-badge" style="color:${dayTypeColor(type)}">${dayTypeLabel(type)}</span>
              </div>
              ${j.did ? `<div class="entry-did">✅ ${j.did.slice(0, 100)}${j.did.length > 100 ? '…' : ''}</div>` : ''}
              ${j.wrong ? `<div class="entry-wrong">❌ ${j.wrong.slice(0, 80)}${j.wrong.length > 80 ? '…' : ''}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ============================================================
// WEEKLY REPORT
// ============================================================
function renderWeekly() {
  const now = new Date();
  const weekDays = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    weekDays.push(fmt(d));
  }

  let totalHours = 0, missed = 0, bestDay = null, worstDay = null;
  let bestH = -1, worstH = Infinity;

  const dayStats = weekDays.map(d => {
    const data = store.getDay(d);
    const h = Object.values(data.hours || {}).reduce((a, b) => a + (parseFloat(b) || 0), 0);
    const type = data.dayType || calcDayType(data);
    totalHours += h;
    if (type === 'missed') missed++;
    if (h > bestH && data.ts) { bestH = h; bestDay = d; }
    if (h < worstH && data.ts) { worstH = h; worstDay = d; }
    return { d, h, type, data };
  });

  const streak = calcStreak();
  const activeDays = 7 - missed;

  return `
    <div class="weekly-view">
      <div class="report-title">This Week's Report</div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-num">${totalHours.toFixed(1)}h</div>
          <div class="stat-lbl">Total Hours</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${activeDays}/7</div>
          <div class="stat-lbl">Active Days</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${missed}</div>
          <div class="stat-lbl">Missed Days</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">🔥${streak}</div>
          <div class="stat-lbl">Current Streak</div>
        </div>
      </div>

      <div class="week-bar-chart">
        <div class="section-title">DAILY BREAKDOWN</div>
        ${dayStats.map(({ d, h, type }) => {
          const label = parseDate(d).toLocaleDateString('en-IN', { weekday: 'short' });
          const pct = Math.min(100, (h / 5) * 100);
          const isB = d === bestDay, isW = d === worstDay && worstDay !== bestDay;
          return `
            <div class="bar-row">
              <div class="bar-label">${label}</div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%;background:${dayTypeColor(type)}"></div>
              </div>
              <div class="bar-val">${h.toFixed(1)}h${isB ? ' 🏆' : isW ? ' ⚠️' : ''}</div>
            </div>
          `;
        }).join('')}
      </div>

      ${bestDay ? `
      <div class="highlight-row">
        <div class="highlight-card best">
          <div class="hl-icon">🏆</div>
          <div class="hl-label">Best Day</div>
          <div class="hl-val">${parseDate(bestDay).toLocaleDateString('en-IN',{weekday:'long'})} · ${bestH.toFixed(1)}h</div>
        </div>
        ${worstDay && worstDay !== bestDay ? `
        <div class="highlight-card worst">
          <div class="hl-icon">⚠️</div>
          <div class="hl-label">Worst Day</div>
          <div class="hl-val">${parseDate(worstDay).toLocaleDateString('en-IN',{weekday:'long'})} · ${worstH.toFixed(1)}h</div>
        </div>` : ''}
      </div>` : ''}

      <div class="summary-box ${missed <= 1 ? 'good' : missed <= 3 ? 'ok' : 'bad'}">
        ${missed === 0 ? '🎯 Perfect week! You showed up every single day.' :
          missed <= 2 ? `✅ Decent week. ${missed} missed day(s). Stay consistent.` :
          `⚠️ ${missed} days missed this week. You need to improve.`}
      </div>
    </div>
  `;
}

// ============================================================
// MONTHLY REPORT
// ============================================================
function renderMonthly() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startDow = firstDay.getDay(); // 0=Sun

  const monthName = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  let productive = 0, missed = 0, totalH = 0;
  const dayMap = {};
  for (let i = 1; i <= daysInMonth; i++) {
    const d = fmt(new Date(year, month, i));
    const data = store.getDay(d);
    const type = data.dayType || calcDayType(data);
    dayMap[i] = { type, data };
    const h = Object.values(data.hours || {}).reduce((a, b) => a + (parseFloat(b) || 0), 0);
    totalH += h;
    if (data.ts) { productive++; }
    else if (new Date(year, month, i) < now) { missed++; }
  }

  const cells = [];
  for (let s = 0; s < startDow; s++) cells.push(`<div class="cal-empty"></div>`);
  for (let i = 1; i <= daysInMonth; i++) {
    const { type } = dayMap[i];
    const isToday = fmt(new Date(year, month, i)) === today();
    const isFuture = new Date(year, month, i) > now;
    cells.push(`
      <div class="cal-day ${isFuture ? 'future' : ''} ${isToday ? 'cal-today' : ''}"
           style="${!isFuture && dayMap[i].data.ts ? `background:${dayTypeColor(type)}22;border-color:${dayTypeColor(type)}` : ''}">
        <span class="cal-num" style="${!isFuture && dayMap[i].data.ts ? `color:${dayTypeColor(type)}` : ''}">${i}</span>
        ${!isFuture && dayMap[i].data.ts ? `<span class="cal-dot" style="background:${dayTypeColor(type)}"></span>` : ''}
      </div>
    `);
  }

  const consistent = productive >= daysInMonth * 0.75;
  const pct = daysInMonth > 0 ? Math.round((productive / Math.max(1, productive + missed)) * 100) : 0;

  return `
    <div class="monthly-view">
      <div class="report-title">${monthName}</div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-num">${productive}</div>
          <div class="stat-lbl">Productive Days</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${missed}</div>
          <div class="stat-lbl">Missed Days</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${totalH.toFixed(0)}h</div>
          <div class="stat-lbl">Total Hours</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">${pct}%</div>
          <div class="stat-lbl">Consistency</div>
        </div>
      </div>

      <div class="cal-legend">
        <span class="leg"><span class="leg-dot" style="background:#22c55e"></span>Green (5h+)</span>
        <span class="leg"><span class="leg-dot" style="background:#eab308"></span>Yellow (2–5h)</span>
        <span class="leg"><span class="leg-dot" style="background:#ef4444"></span>Red (&lt;2h)</span>
        <span class="leg"><span class="leg-dot" style="background:#8b5cf6"></span>Bad Day</span>
      </div>

      <div class="calendar-grid">
        ${['S','M','T','W','T','F','S'].map(d => `<div class="cal-header">${d}</div>`).join('')}
        ${cells.join('')}
      </div>

      <div class="summary-box ${consistent ? 'good' : 'bad'}">
        ${consistent
          ? `🎯 You stayed consistent this month! ${productive} productive days. Keep it up.`
          : `⚠️ You need improvement. Only ${productive} productive days. Push harder next month.`}
      </div>
    </div>
  `;
}

// ============================================================
// EVENT HANDLERS
// ============================================================
function attachEvents() {
  // Nav
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentView = btn.dataset.view;
      currentDate = today();
      renderApp();
    });
  });

  // Date navigation
  document.getElementById('prevDay')?.addEventListener('click', () => {
    const d = parseDate(currentDate);
    d.setDate(d.getDate() - 1);
    currentDate = fmt(d);
    renderApp();
  });
  document.getElementById('nextDay')?.addEventListener('click', () => {
    const d = parseDate(currentDate);
    d.setDate(d.getDate() + 1);
    if (fmt(d) <= today()) { currentDate = fmt(d); renderApp(); }
  });

  // Bad day toggle
  document.getElementById('badDayToggle')?.addEventListener('click', () => {
    const data = store.getDay(currentDate);
    data.badDay = !data.badDay;
    store.setDay(currentDate, data);
    renderApp();
  });

  // Task checkboxes
  document.querySelectorAll('.task-check').forEach(cb => {
    cb.addEventListener('change', () => {
      const data = store.getDay(currentDate);
      data.tasks[cb.dataset.id] = cb.checked;
      data.ts = Date.now();
      store.setDay(currentDate, data);
      // update UI lightly
      const card = cb.closest('.task-card');
      if (card) card.classList.toggle('done', cb.checked);
    });
  });

  // Hours inputs
  document.querySelectorAll('.hours-input').forEach(inp => {
    inp.addEventListener('change', () => {
      const data = store.getDay(currentDate);
      data.hours[inp.dataset.id] = parseFloat(inp.value) || 0;
      if (parseFloat(inp.value) > 0) { data.ts = Date.now(); data.tasks[inp.dataset.id] = true; }
      store.setDay(currentDate, data);
      refreshDayStatus();
    });
  });

  // Save today
  document.getElementById('saveDay')?.addEventListener('click', () => {
    const data = store.getDay(currentDate);
    data.ts = Date.now();
    data.dayType = calcDayType(data);
    store.setDay(currentDate, data);
    showToast('✓ Day saved!');
    renderApp();
  });

  // Journal save
  document.getElementById('saveJournal')?.addEventListener('click', () => {
    const data = store.getDay(currentDate);
    data.journal = {
      did: document.getElementById('j-did')?.value || '',
      wrong: document.getElementById('j-wrong')?.value || ''
    };
    data.ts = Date.now();
    store.setDay(currentDate, data);
    showToast('✓ Journal saved!');
    renderApp();
  });
}

function refreshDayStatus() {
  const dayData = store.getDay(currentDate);
  const type = calcDayType(dayData);
  const total = Object.values(dayData.hours || {}).reduce((a, b) => a + (parseFloat(b) || 0), 0);

  const badge = document.querySelector('.day-badge');
  const totalEl = document.querySelector('.total-hours');
  if (badge) { badge.textContent = dayTypeLabel(type); badge.style.setProperty('--badge-color', dayTypeColor(type)); }
  if (totalEl) totalEl.textContent = `${total.toFixed(1)}h studied`;

  // update progress bar
  const pw = document.querySelector('.progress-fill');
  if (pw) {
    const pct = Math.min(100, (total / 5) * 100);
    const color = total < 2 ? '#ef4444' : total < 5 ? '#eab308' : '#22c55e';
    pw.style.width = pct + '%';
    pw.style.background = color;
  }
  const ph = document.querySelector('.progress-label span:last-child');
  if (ph) ph.textContent = `${total.toFixed(1)}h / 5h`;

  const streak = calcStreak();
  const sp = document.querySelector('.stat-pill.streak');
  if (sp) sp.textContent = `🔥 ${streak} day streak`;
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2500);
}

// Auto-mark missed days on load
function checkMissedDays() {
  const now = new Date();
  for (let i = 1; i <= 30; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const ds = fmt(d);
    const data = store.getDay(ds);
    if (!data.ts && !data.dayType) {
      data.dayType = 'missed';
      store.setDay(ds, data);
    }
  }
}

// ============================================================
// BOOT
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  checkMissedDays();
  renderApp();

  // PWA install prompt
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    const btn = document.getElementById('installBtn');
    if (btn) { btn.style.display = 'block'; btn.addEventListener('click', () => { deferredPrompt.prompt(); }); }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(console.warn);
  }
});
