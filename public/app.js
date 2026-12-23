'use strict';

// Frontend Team — vanilla JS, built to DESIGN.md (UI/UX Designer Team).
// All user/report data rendered with textContent/createElement only
// (no innerHTML anywhere) to prevent XSS.

const $ = (id) => document.getElementById(id);

const LEVEL_COLORS = { fewer: 'var(--ok)', verify: 'var(--warn)', high: 'var(--high)', very_high: 'var(--very)' };
// English / Tamil only (DESIGN.md §13): every string via the shared dictionary.
const I18N = window.OfferCheckI18n;
const t = (key, vars) => I18N.t(key, vars);
const levelShort = (level) => t('levelShort.' + level);
const levelLabel = (level) => t('level.' + level + '.label');
const signalTitle = (id) => t('signal.' + id + '.title');
const categoryLabel = (c) => t('category.' + c);
const statusLabel = (st) => t('status.' + st);
const dateLocale = () => (I18N.lang === 'ta' ? 'ta-IN' : 'en-IN');
const fmtDateTime = (v) => new Date(v).toLocaleString(dateLocale());
const fmtDate = (v) => new Date(v).toLocaleDateString(dateLocale());

let lastCheck = null;
let currentUser = null;
let authMode = 'login';
let editingReportId = null;
let reportOffset = 0;
const REPORT_PAGE = 20;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

let wakeTimer = null;
async function api(url, options = {}) {
  // Free hosting sleeps: if the server is slow to wake, say so honestly.
  clearTimeout(wakeTimer);
  wakeTimer = setTimeout(() => { const b = $('wakeBanner'); if (b) b.classList.remove('hidden'); }, 2500);
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        'Accept-Language': I18N.lang,
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || t('common.errorGeneric'));
    return data;
  } catch (err) {
    if (err instanceof TypeError) { // network failure / offline / server sleeping hard
      throw new Error(t('common.networkError'));
    }
    throw err;
  } finally {
    clearTimeout(wakeTimer);
    const b = $('wakeBanner'); if (b) b.classList.add('hidden');
  }
}

const postJson = (url, body) => api(url, { method: 'POST', body: JSON.stringify(body) });

// ---------- auth ----------
function setAuthMode(mode) {
  authMode = mode;
  $('authTitle').textContent = mode === 'login' ? t('auth.login') : t('auth.register');
  $('authSubmitBtn').textContent = mode === 'login' ? t('auth.login') : t('auth.register');
  $('authSwitchBtn').textContent = mode === 'login' ? t('auth.switchToRegister') : t('auth.switchToLogin');
  $('nameRow').classList.toggle('hidden', mode === 'login');
  $('authPassword').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('authError').textContent = '';
}

function showAuth(mode) {
  setAuthMode(mode);
  $('authCard').classList.remove('hidden');
  $('authCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderAuthState() {
  const loggedIn = !!currentUser;
  $('authStatus').textContent = loggedIn
    ? t('auth.welcome', { name: currentUser.name }) +
      (currentUser.role === 'admin' ? ' ' + t('auth.adminTag') : '')
    : t('auth.guestStatus');
  $('navLoginBtn').classList.toggle('hidden', loggedIn);
  $('navRegisterBtn').classList.toggle('hidden', loggedIn);
  $('navDashboardBtn').classList.toggle('hidden', !loggedIn);
  $('logoutBtn').classList.toggle('hidden', !loggedIn);
  $('navAdminBtn').classList.toggle('hidden', !(loggedIn && currentUser.role === 'admin'));
  if (!loggedIn) {
    $('dashboardCard').classList.add('hidden');
    $('adminCard').classList.add('hidden');
  }
}

async function refreshMe() {
  try {
    const data = await api('/api/auth/me');
    currentUser = data.user;
  } catch {
    currentUser = null;
  }
  renderAuthState();
}

async function submitAuth(e) {
  e.preventDefault();
  $('authError').textContent = '';
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  const name = $('authName').value.trim();
  if (authMode === 'register' && name.length < 2) { $('authError').textContent = t('auth.nameError'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $('authError').textContent = t('auth.emailError'); return; }
  if (password.length < 8) { $('authError').textContent = t('auth.passwordError'); return; }
  const btn = $('authSubmitBtn');
  btn.disabled = true;
  btn.textContent = t('auth.wait');
  try {
    const data = authMode === 'login'
      ? await postJson('/api/auth/login', { email, password })
      : await postJson('/api/auth/register', { name, email, password });
    currentUser = data.user;
    $('authPassword').value = '';
    $('authCard').classList.add('hidden');
    renderAuthState();
    await loadDashboard();
  } catch (err) {
    $('authError').textContent = err.message;
  } finally {
    btn.disabled = false;
    setAuthMode(authMode);
  }
}

async function logout() {
  try { await postJson('/api/auth/logout', {}); } catch { /* session already gone */ }
  currentUser = null;
  renderAuthState();
}

// ---------- dashboard ----------
async function loadDashboard() {
  if (!currentUser) return;
  $('dashboardCard').classList.remove('hidden');
  $('dashboardHello').textContent = currentUser.name + ' · ' + currentUser.email;
  $('historyList').replaceChildren(el('li', t('common.loading'), 'hint'));
  $('myReportList').replaceChildren(el('li', t('common.loading'), 'hint'));
  try {
    const [hist, mine] = await Promise.all([api('/api/me/history'), api('/api/me/reports')]);
    renderHistory(hist.history);
    renderMyReports(mine.reports);
  } catch (err) {
    $('historyEmpty').textContent = err.message;
  }
}

function renderHistory(history) {
  const list = $('historyList');
  list.replaceChildren();
  $('historyEmpty').textContent = history.length ? '' : t('history.empty');
  for (const h of history) {
    const li = el('li');
    li.append(
      el('span', levelShort(h.level) + ' · ' + h.score + '/100', 'badge ' + h.level),
      el('strong', ' ' + levelLabel(h.level)),
      el('p', fmtDateTime(h.createdAt) + ' · ' + t('common.signals') + ': ' +
        (h.signals.map((s) => signalTitle(s.id)).join(', ') || t('common.none')), 'hint')
    );
    const del = el('button', t('common.delete'), 'btn ghost small');
    del.type = 'button';
    del.addEventListener('click', async () => {
      del.disabled = true;
      try { await api('/api/me/history/' + h.id, { method: 'DELETE' }); await loadDashboard(); }
      catch (err) { $('historyEmpty').textContent = err.message; del.disabled = false; }
    });
    li.appendChild(del);
    list.appendChild(li);
  }
}

function renderMyReports(reports) {
  const list = $('myReportList');
  list.replaceChildren();
  $('myReportEmpty').textContent = reports.length ? '' : t('myReports.empty');
  for (const r of reports) {
    const li = el('li');
    li.append(
      el('span', levelShort(r.level) + ' · ' + r.score + '/100', 'badge ' + r.level),
      el('strong', ' ' + (r.companyLabel || t('reports.noCompany')) + ' · ' + categoryLabel(r.category) + ' · ' + statusLabel(r.status)),
      el('p', fmtDateTime(r.createdAt), 'hint')
    );
    if (r.summary) li.appendChild(el('p', r.summary));
    const edit = el('button', t('common.edit'), 'btn ghost small');
    edit.type = 'button';
    edit.addEventListener('click', () => {
      editingReportId = r.id;
      $('editCompany').value = r.companyLabel;
      $('editCategory').value = r.category;
      $('editSummary').value = r.summary;
      $('editMsg').textContent = '';
      $('editReportBox').classList.remove('hidden');
      $('editReportBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    const del = el('button', t('common.delete'), 'btn ghost small');
    del.type = 'button';
    del.addEventListener('click', async () => {
      del.disabled = true;
      try { await api('/api/me/reports/' + r.id, { method: 'DELETE' }); await loadDashboard(); await loadReports(true); await loadStats(); }
      catch (err) { $('myReportEmpty').textContent = err.message; del.disabled = false; }
    });
    li.append(edit, del);
    list.appendChild(li);
  }
}

async function saveEditReport() {
  if (!editingReportId) return;
  const btn = $('editSaveBtn');
  btn.disabled = true;
  try {
    const data = await api('/api/me/reports/' + editingReportId, {
      method: 'PATCH',
      body: JSON.stringify({
        companyLabel: $('editCompany').value,
        category: $('editCategory').value,
        summary: $('editSummary').value,
      }),
    });
    $('editMsg').textContent = data.message;
    editingReportId = null;
    $('editReportBox').classList.add('hidden');
    await loadDashboard();
  } catch (err) {
    $('editMsg').textContent = err.message;
  } finally {
    btn.disabled = false;
  }
}

// ---------- admin ----------
async function loadAdmin() {
  if (!currentUser || currentUser.role !== 'admin') return;
  $('adminCard').classList.remove('hidden');
  $('adminReportList').replaceChildren(el('li', t('common.loading'), 'hint'));
  const q = encodeURIComponent($('adminQ').value.trim());
  const status = encodeURIComponent($('adminStatus').value);
  try {
    const [data, stats, users, fb] = await Promise.all([
      api('/api/admin/reports?q=' + q + '&status=' + status + '&limit=50'),
      api('/api/admin/stats'),
      api('/api/admin/users'),
      api('/api/admin/feedback'),
    ]);
    const flist = $('adminFeedbackList');
    flist.replaceChildren();
    $('adminFeedbackEmpty').textContent = fb.feedback.length ? '' : t('admin.noFeedback');
    for (const f of fb.feedback) {
      const li = el('li');
      li.append(
        el('span', t('feedbackKind.' + f.kind), 'badge'),
        el('p', f.message),
        el('p', fmtDateTime(f.createdAt) +
          (f.score != null ? ' · ' + f.score + '/100 (' + levelShort(f.level) + ')' : ''), 'hint')
      );
      const del = el('button', t('common.delete'), 'btn ghost small');
      del.type = 'button';
      del.addEventListener('click', async () => {
        del.disabled = true;
        try { await api('/api/admin/feedback/' + f.id, { method: 'DELETE' }); await loadAdmin(); }
        catch (err) { $('adminFeedbackEmpty').textContent = err.message; del.disabled = false; }
      });
      li.appendChild(del);
      flist.appendChild(li);
    }
    const box = $('adminStats');
    box.replaceChildren();
    for (const [num, label] of [
      [stats.byStatus.pending || 0, t('admin.pendingReports')],
      [stats.byStatus.approved || 0, t('admin.approvedReports')],
      [stats.byStatus.rejected || 0, t('admin.rejectedReports')],
      [stats.users, t('admin.registeredUsers')],
    ]) {
      const div = el('div', null, 'stat');
      div.append(el('strong', String(num)), el('span', label));
      box.appendChild(div);
    }
    const list = $('adminReportList');
    list.replaceChildren();
    $('adminEmpty').textContent = data.total === 0 ? t('admin.noReportsFilter') : t('admin.reportsCount', { count: data.total });
    for (const r of data.reports) {
      const li = el('li');
      li.append(
        el('span', levelShort(r.level) + ' · ' + r.score + '/100', 'badge ' + r.level),
        el('strong', ' ' + (r.companyLabel || t('reports.noCompany')) + ' · ' + categoryLabel(r.category) + ' · ' + statusLabel(r.status)),
        el('p', fmtDateTime(r.createdAt) + ' · ' + t('common.signals') + ': ' + r.signals.map(signalTitle).join(', '), 'hint')
      );
      if (r.summary) li.appendChild(el('p', r.summary));
      for (const [label, statusValue] of [[t('admin.approve'), 'approved'], [t('admin.reject'), 'rejected'], [t('admin.pendingBtn'), 'pending']]) {
        if (r.status === statusValue) continue;
        const btn = el('button', label, 'btn ghost small');
        btn.type = 'button';
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await api('/api/admin/reports/' + r.id, { method: 'PATCH', body: JSON.stringify({ status: statusValue }) });
            await loadAdmin(); await loadReports(true); await loadStats();
          } catch (err) { $('adminEmpty').textContent = err.message; btn.disabled = false; }
        });
        li.appendChild(btn);
      }
      const del = el('button', t('common.delete'), 'btn ghost small');
      del.type = 'button';
      del.addEventListener('click', async () => {
        del.disabled = true;
        try {
          await api('/api/admin/reports/' + r.id, { method: 'DELETE' });
          await loadAdmin(); await loadReports(true); await loadStats();
        } catch (err) { $('adminEmpty').textContent = err.message; del.disabled = false; }
      });
      li.appendChild(del);
      list.appendChild(li);
    }
    const ulist = $('adminUserList');
    ulist.replaceChildren();
    for (const u of users.users) {
      ulist.appendChild(el('li', u.name + ' · ' + u.email + ' · ' + t('role.' + u.role) + ' · ' + fmtDate(u.createdAt)));
    }
  } catch (err) {
    $('adminEmpty').textContent = err.message;
  }
}

// ---------- checker ----------
function collectAnswers() {
  const answers = {};
  document.querySelectorAll('[data-answer]').forEach((box) => { answers[box.dataset.answer] = box.checked; });
  return answers;
}
const currentInput = () => ({ message: $('message').value, answers: collectAnswers() });

function renderResult(result, { scroll = true } = {}) {
  lastCheck = result;
  $('resultCard').classList.remove('hidden');
  $('scoreNum').textContent = String(result.score);
  $('levelLabel').textContent = levelLabel(result.level);
  $('levelLabel').style.color = LEVEL_COLORS[result.level] || 'var(--text)';
  const fill = $('meterFill');
  fill.style.width = result.score + '%';
  fill.parentElement.setAttribute('aria-valuenow', String(result.score));
  fill.style.background = LEVEL_COLORS[result.level] || 'var(--primary)';
  document.querySelector('.scoreBlock').style.borderColor = LEVEL_COLORS[result.level] || 'var(--primary)';

  const list = $('signalList');
  list.replaceChildren();
  if (!result.signals.length) {
    list.appendChild(el('li', t('result.noSignals')));
  }
  for (const s of result.signals) {
    const li = el('li', null, s.critical ? 'critical' : s.positive ? 'positive' : '');
    li.append(
      el('span', (s.points > 0 ? '+' : '') + s.points, 'points'),
      el('strong', signalTitle(s.id) + (s.critical ? ' ' + t('result.criticalTag') : '')),
      el('p', t('signal.' + s.id + '.why'))
    );
    list.appendChild(li);
  }
  const checklist = $('checklist');
  checklist.replaceChildren();
  const steps = [];
  for (const s of result.signals) {
    if (!s.positive) {
      const step = t('signal.' + s.id + '.verify');
      if (!steps.includes(step)) steps.push(step);
    }
  }
  for (const key of ['checklist.base1', 'checklist.base2', 'checklist.base3', 'checklist.base4', 'checklist.base5']) {
    if (!steps.includes(t(key))) steps.push(t(key));
  }
  for (const step of steps) checklist.appendChild(el('li', step));
  $('disclaimer').textContent = t('disclaimer');
  $('historyNote').textContent = result.savedToHistory
    ? t('result.historySaved')
    : t('result.guestNote');
  $('saveMsg').textContent = '';
  $('saveBtn').disabled = false;
  $('shareMsg').textContent = '';
  $('resultFeedbackMsg').textContent = '';
  if (scroll) {
    $('resultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('resultHeading').focus({ preventScroll: true });
  }
}

async function runCheck() {
  $('checkError').textContent = '';
  const btn = $('checkBtn');
  btn.disabled = true;
  btn.textContent = t('checker.checking');
  try {
    renderResult(await postJson('/api/check', currentInput()));
    if (currentUser) loadDashboard();
  } catch (err) {
    $('checkError').textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = t('checker.check');
  }
}

async function saveReport() {
  if (!lastCheck) return;
  const btn = $('saveBtn');
  btn.disabled = true;
  try {
    const data = await postJson('/api/reports', {
      ...currentInput(),
      companyLabel: $('companyLabel').value,
      category: $('category').value,
      summary: $('summary').value,
    });
    $('saveMsg').textContent = data.message + ' ' + t('save.scoreNote', { score: data.score, level: levelShort(data.level) });
    if (currentUser) loadDashboard();
    if (currentUser && currentUser.role === 'admin') loadAdmin();
  } catch (err) {
    $('saveMsg').textContent = err.message;
    btn.disabled = false;
  }
}

// ---------- share + feedback ----------
function resultSummary() {
  if (!lastCheck) return '';
  const top = lastCheck.signals.filter((x) => !x.positive).slice(0, 3).map((x) => signalTitle(x.id));
  return t('share.summary', { score: lastCheck.score, level: levelLabel(lastCheck.level) }) + ' ' +
    (top.length ? t('share.signals', { signals: top.join('; ') }) : t('share.noSignals')) + ' ' +
    t('share.footer', { url: location.origin + '/' });
}

async function sendFeedback(kind, message, msgEl, btn) {
  if (btn) btn.disabled = true;
  try {
    const data = await postJson('/api/feedback', {
      kind, message,
      score: lastCheck ? lastCheck.score : null,
      level: lastCheck ? lastCheck.level : null,
    });
    msgEl.textContent = data.message;
    return true;
  } catch (err) {
    msgEl.textContent = err.message;
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------- public reports & stats ----------
async function loadStats() {
  try {
    const s = await api('/api/stats');
    const box = $('stats');
    box.replaceChildren();
    for (const [num, label] of [
      [s.total, t('stats.approved')],
      [s.last7Days, t('stats.last7')],
      [(s.byLevel.high || 0) + (s.byLevel.very_high || 0), t('stats.high')],
      [s.topSignals.length ? s.topSignals[0].count : 0, t('stats.topSignal')],
    ]) {
      const div = el('div', null, 'stat');
      div.append(el('strong', String(num)), el('span', label));
      box.appendChild(div);
    }
  } catch {
    $('stats').replaceChildren(el('p', t('stats.loadError'), 'hint'));
  }
}

async function loadReports(reset = false) {
  if (reset) reportOffset = 0;
  const q = encodeURIComponent($('searchQ').value.trim());
  const risk = encodeURIComponent($('searchRisk').value);
  const list = $('reportList');
  if (reset) list.replaceChildren(el('li', t('common.loading'), 'hint'));
  try {
    const data = await api('/api/reports?q=' + q + '&risk=' + risk + '&limit=' + REPORT_PAGE + '&offset=' + reportOffset);
    if (reset) list.replaceChildren();
    $('reportEmpty').textContent = data.total === 0
      ? t('reports.empty')
      : t('reports.countNote', { count: data.total });
    for (const r of data.reports) {
      const li = el('li');
      li.append(
        el('span', levelShort(r.level) + ' · ' + r.score + '/100', 'badge ' + r.level),
        el('strong', ' ' + (r.companyLabel || t('reports.noCompany')) + ' · ' + categoryLabel(r.category)),
        el('p', fmtDateTime(r.createdAt) + ' · ' + t('reports.note'), 'hint')
      );
      if (r.summary) li.appendChild(el('p', r.summary));
      if (r.signals.length) li.appendChild(el('p', t('common.signals') + ': ' + r.signals.map(signalTitle).join(', '), 'hint'));
      list.appendChild(li);
    }
    $('retryReportsBtn').classList.add('hidden');
    reportOffset += data.reports.length;
    $('loadMoreBtn').classList.toggle('hidden', reportOffset >= data.total);
  } catch {
    $('reportEmpty').textContent = t('reports.loadError');
    $('retryReportsBtn').classList.remove('hidden');
  }
}

function download(url) {
  const a = document.createElement('a');
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function setSample(text) {
  $('message').value = text;
  updateCount();
  document.querySelectorAll('[data-answer]').forEach((box) => { box.checked = false; });
  $('checkError').textContent = '';
}
function updateCount() { $('charCount').textContent = String($('message').value.length); }

// ---------- language switch: re-render dynamic text in the new language ----------
let appReady = false;
document.addEventListener('offercheck:lang', () => {
  renderAuthState();
  setAuthMode(authMode);
  for (const id of ['authError', 'checkError', 'shareMsg', 'resultFeedbackMsg',
    'generalFeedbackMsg', 'copyMsg', 'saveMsg', 'editMsg', 'accountMsg']) {
    const node = $(id);
    if (node) node.textContent = '';
  }
  if (lastCheck) renderResult(lastCheck, { scroll: false });
  if (!appReady) return;
  loadStats();
  loadReports(true);
  if (currentUser) loadDashboard();
  if (currentUser && currentUser.role === 'admin') loadAdmin();
  appReady = true;
});

// ---------- wiring ----------
document.addEventListener('DOMContentLoaded', async () => {
  $('message').addEventListener('input', updateCount);
  $('checkBtn').addEventListener('click', runCheck);
  $('saveBtn').addEventListener('click', saveReport);
  $('sampleRisky').addEventListener('click', () => setSample(t('sample.riskyText')));
  $('sampleSafe').addEventListener('click', () => setSample(t('sample.safeText')));
  $('sampleCritical').addEventListener('click', () => setSample(t('sample.criticalText')));
  $('shareWhatsAppBtn').addEventListener('click', () => {
    if (!lastCheck) return;
    window.open('https://wa.me/?text=' + encodeURIComponent(resultSummary()), '_blank', 'noopener');
  });
  $('copyResultBtn').addEventListener('click', async () => {
    if (!lastCheck) return;
    try {
      await navigator.clipboard.writeText(resultSummary());
      $('shareMsg').textContent = t('share.copied');
    } catch {
      $('shareMsg').textContent = resultSummary();
    }
  });
  $('shareResultBtn').addEventListener('click', async () => {
    if (!lastCheck) return;
    if (navigator.share) {
      try { await navigator.share({ title: t('share.titleText'), text: resultSummary(), url: location.origin + '/' }); }
      catch { /* user cancelled share */ }
    } else {
      $('shareMsg').textContent = t('share.noNative');
    }
  });
  $('sendResultFeedbackBtn').addEventListener('click', async () => {
    const text = $('resultFeedbackText').value.trim();
    if (!text) { $('resultFeedbackMsg').textContent = t('resultFeedback.emptyError'); return; }
    if (await sendFeedback('result_wrong', text, $('resultFeedbackMsg'), $('sendResultFeedbackBtn'))) {
      $('resultFeedbackText').value = '';
    }
  });
  $('helpfulBtn').addEventListener('click', () =>
    sendFeedback('helpful', t('resultFeedback.helpfulPreset'), $('resultFeedbackMsg'), $('helpfulBtn')));
  $('sendGeneralFeedbackBtn').addEventListener('click', async () => {
    const text = $('generalFeedbackText').value.trim();
    if (!text) { $('generalFeedbackMsg').textContent = t('feedback.emptyError'); return; }
    if (await sendFeedback($('feedbackKind').value, text, $('generalFeedbackMsg'), $('sendGeneralFeedbackBtn'))) {
      $('generalFeedbackText').value = '';
    }
  });
  $('retryReportsBtn').addEventListener('click', () => { loadReports(true); loadStats(); });
  $('clearBtn').addEventListener('click', () => {
    setSample('');
    $('resultCard').classList.add('hidden');
    lastCheck = null;
  });
  document.querySelectorAll('.copyBtn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($(btn.dataset.copy).value);
        $('copyMsg').textContent = t('templates.copied');
      } catch {
        $(btn.dataset.copy).select();
        $('copyMsg').textContent = t('templates.selectCopy');
      }
    });
  });
  $('searchForm').addEventListener('submit', (e) => { e.preventDefault(); loadReports(true); });
  $('searchRisk').addEventListener('change', () => loadReports(true));
  $('loadMoreBtn').addEventListener('click', () => loadReports(false));
  $('exportCsvBtn').addEventListener('click', () => download('/api/reports/export.csv'));

  $('navLoginBtn').addEventListener('click', () => showAuth('login'));
  $('navRegisterBtn').addEventListener('click', () => showAuth('register'));
  $('authSwitchBtn').addEventListener('click', () => setAuthMode(authMode === 'login' ? 'register' : 'login'));
  $('authCloseBtn').addEventListener('click', () => $('authCard').classList.add('hidden'));
  $('authForm').addEventListener('submit', submitAuth);
  $('logoutBtn').addEventListener('click', logout);
  $('navDashboardBtn').addEventListener('click', async () => {
    await loadDashboard();
    $('dashboardCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('navAdminBtn').addEventListener('click', async () => {
    await loadAdmin();
    $('adminCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('adminFilterForm').addEventListener('submit', (e) => { e.preventDefault(); loadAdmin(); });
  $('adminStatus').addEventListener('change', loadAdmin);
  $('editSaveBtn').addEventListener('click', saveEditReport);
  $('editCancelBtn').addEventListener('click', () => {
    editingReportId = null;
    $('editReportBox').classList.add('hidden');
  });
  $('changePasswordBtn').addEventListener('click', async () => {
    $('accountMsg').textContent = '';
    try {
      const data = await postJson('/api/auth/change-password', {
        currentPassword: $('currentPassword').value,
        newPassword: $('newPassword').value,
      });
      $('currentPassword').value = '';
      $('newPassword').value = '';
      $('accountMsg').textContent = data.message;
    } catch (err) { $('accountMsg').textContent = err.message; }
  });
  $('exportMyDataBtn').addEventListener('click', () => download('/api/me/export'));
  $('deleteAccountBtn').addEventListener('click', async () => {
    $('accountMsg').textContent = '';
    try {
      await api('/api/auth/me', { method: 'DELETE', body: JSON.stringify({ password: $('deletePassword').value }) });
      currentUser = null;
      renderAuthState();
      $('accountMsg').textContent = t('account.deleted');
    } catch (err) { $('accountMsg').textContent = err.message; }
  });

  // Offline honesty + installable PWA shell (checking still needs server).
  const setOffline = () => $('offlineBanner').classList.toggle('hidden', navigator.onLine);
  window.addEventListener('online', setOffline);
  window.addEventListener('offline', setOffline);
  setOffline();
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    $('installBtn').classList.remove('hidden');
  });
  $('installBtn').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    $('installBtn').classList.add('hidden');
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* shell cache optional */ });
  }

  updateCount();
  await refreshMe();
  loadStats();
  loadReports(true);
  if (currentUser) loadDashboard();
  if (currentUser && currentUser.role === 'admin') loadAdmin();
  appReady = true;
});
