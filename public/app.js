'use strict';

// Frontend Team — vanilla JS, built to DESIGN.md (UI/UX Designer Team).
// All user/report data rendered with textContent/createElement only
// (no innerHTML anywhere) to prevent XSS.

const $ = (id) => document.getElementById(id);

const LEVEL_COLORS = { fewer: '#177245', verify: '#8a5a12', high: '#c2410c', very_high: '#b91c1c' };
const LEVEL_SHORT = { fewer: 'Fewer signals', verify: 'Verify carefully', high: 'High caution', very_high: 'Very high caution' };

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
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Edho problem. Thirumba try pannu.');
    return data;
  } catch (err) {
    if (err instanceof TypeError) { // network failure / offline / server sleeping hard
      throw new Error('Server connect panna mudiyala. Internet check panni, konjam wait panni thirumba try pannu.');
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
  $('authTitle').textContent = mode === 'login' ? 'Login' : 'Register';
  $('authSubmitBtn').textContent = mode === 'login' ? 'Login' : 'Register pannu';
  $('authSwitchBtn').textContent = mode === 'login' ? 'Account illa? Register pannu' : 'Already account iruka? Login pannu';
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
    ? 'Vanakkam, ' + currentUser.name + (currentUser.role === 'admin' ? ' (Admin)' : '')
    : 'Guest mode — login pannama check panna mudiyum';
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
  if (authMode === 'register' && name.length < 2) { $('authError').textContent = 'Name podu (minimum 2 letters).'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $('authError').textContent = 'Correct email podu.'; return; }
  if (password.length < 8) { $('authError').textContent = 'Password minimum 8 characters venum.'; return; }
  const btn = $('authSubmitBtn');
  btn.disabled = true;
  btn.textContent = 'Wait pannu...';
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
  $('historyList').replaceChildren(el('li', 'Loading...', 'hint'));
  $('myReportList').replaceChildren(el('li', 'Loading...', 'hint'));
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
  $('historyEmpty').textContent = history.length ? '' : 'Innum check history illa. Login panni check panna inga save aagum.';
  for (const h of history) {
    const li = el('li');
    li.append(
      el('span', LEVEL_SHORT[h.level] + ' · ' + h.score + '/100', 'badge ' + h.level),
      el('strong', ' ' + h.levelLabel),
      el('p', new Date(h.createdAt).toLocaleString('en-IN') + ' · Signals: ' +
        (h.signals.map((s) => s.title).join(', ') || 'none'), 'hint')
    );
    const del = el('button', 'Delete', 'btn ghost small');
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
  $('myReportEmpty').textContent = reports.length ? '' : 'Innum reports save pannala.';
  for (const r of reports) {
    const li = el('li');
    li.append(
      el('span', LEVEL_SHORT[r.level] + ' · ' + r.score + '/100', 'badge ' + r.level),
      el('strong', ' ' + (r.companyLabel || '(company name sollala)') + ' · ' + r.category + ' · ' + r.status),
      el('p', new Date(r.createdAt).toLocaleString('en-IN'), 'hint')
    );
    if (r.summary) li.appendChild(el('p', r.summary));
    const edit = el('button', 'Edit', 'btn ghost small');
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
    const del = el('button', 'Delete', 'btn ghost small');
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
  $('adminReportList').replaceChildren(el('li', 'Loading...', 'hint'));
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
    $('adminFeedbackEmpty').textContent = fb.feedback.length ? '' : 'Innum feedback illa.';
    for (const f of fb.feedback) {
      const li = el('li');
      li.append(
        el('span', f.kind, 'badge'),
        el('p', f.message),
        el('p', new Date(f.createdAt).toLocaleString('en-IN') +
          (f.score != null ? ' · score ' + f.score + '/100 (' + (LEVEL_SHORT[f.level] || f.level) + ')' : ''), 'hint')
      );
      const del = el('button', 'Delete', 'btn ghost small');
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
      [stats.byStatus.pending || 0, 'pending reports'],
      [stats.byStatus.approved || 0, 'approved reports'],
      [stats.byStatus.rejected || 0, 'rejected reports'],
      [stats.users, 'registered users'],
    ]) {
      const div = el('div', null, 'stat');
      div.append(el('strong', String(num)), el('span', label));
      box.appendChild(div);
    }
    const list = $('adminReportList');
    list.replaceChildren();
    $('adminEmpty').textContent = data.total === 0 ? 'Indha filter-la reports illa.' : data.total + ' report(s).';
    for (const r of data.reports) {
      const li = el('li');
      li.append(
        el('span', LEVEL_SHORT[r.level] + ' · ' + r.score + '/100', 'badge ' + r.level),
        el('strong', ' ' + (r.companyLabel || '(company name sollala)') + ' · ' + r.category + ' · ' + r.status),
        el('p', new Date(r.createdAt).toLocaleString('en-IN') + ' · Signals: ' + r.signals.join(', '), 'hint')
      );
      if (r.summary) li.appendChild(el('p', r.summary));
      for (const [label, statusValue] of [['Approve', 'approved'], ['Reject', 'rejected'], ['Pending', 'pending']]) {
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
      const del = el('button', 'Delete', 'btn ghost small');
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
      ulist.appendChild(el('li', u.name + ' · ' + u.email + ' · ' + u.role + ' · ' + new Date(u.createdAt).toLocaleDateString('en-IN')));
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

function renderResult(result) {
  lastCheck = result;
  $('resultCard').classList.remove('hidden');
  $('scoreNum').textContent = String(result.score);
  $('levelLabel').textContent = result.levelLabel;
  $('levelLabel').style.color = LEVEL_COLORS[result.level] || '#17203a';
  const fill = $('meterFill');
  fill.style.width = result.score + '%';
  fill.parentElement.setAttribute('aria-valuenow', String(result.score));
  fill.style.background = LEVEL_COLORS[result.level] || '#2456d6';
  document.querySelector('.scoreCircle').style.borderColor = LEVEL_COLORS[result.level] || '#2456d6';

  const list = $('signalList');
  list.replaceChildren();
  if (!result.signals.length) {
    list.appendChild(el('li', 'No risk signals found in this message. Still do the normal verification steps below.'));
  }
  for (const s of result.signals) {
    const li = el('li', null, s.critical ? 'critical' : s.positive ? 'positive' : '');
    li.append(
      el('span', (s.points > 0 ? '+' : '') + s.points, 'points'),
      el('strong', s.title + (s.critical ? ' (critical)' : '')),
      el('p', s.why)
    );
    list.appendChild(li);
  }
  const checklist = $('checklist');
  checklist.replaceChildren();
  for (const step of result.checklist) checklist.appendChild(el('li', step));
  $('disclaimer').textContent = result.disclaimer;
  $('historyNote').textContent = result.savedToHistory
    ? 'Indha check un dashboard history-la save aachu.'
    : 'Guest check — history save aagala. Login panna history save aagum.';
  $('saveMsg').textContent = '';
  $('saveBtn').disabled = false;
  $('shareMsg').textContent = '';
  $('resultFeedbackMsg').textContent = '';
  $('resultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('resultHeading').focus({ preventScroll: true });
}

async function runCheck() {
  $('checkError').textContent = '';
  const btn = $('checkBtn');
  btn.disabled = true;
  btn.textContent = 'Checking...';
  try {
    renderResult(await postJson('/api/check', currentInput()));
    if (currentUser) loadDashboard();
  } catch (err) {
    $('checkError').textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Check pannu';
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
    $('saveMsg').textContent = data.message + ' (score ' + data.score + ', ' + LEVEL_SHORT[data.level] + ')';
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
  const top = lastCheck.signals.filter((x) => !x.positive).slice(0, 3).map((x) => x.title);
  return 'OfferCheck result: ' + lastCheck.score + '/100 — ' + lastCheck.levelLabel + '.' +
    (top.length ? ' Signals: ' + top.join('; ') + '.' : ' Periya risk signals illa.') +
    ' Idhu company verdict illa, message signals dhaan. Pay panna munnadi verify pannu: ' +
    location.origin + '/';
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
      [s.total, 'approved reports'],
      [s.last7Days, 'last 7 days'],
      [(s.byLevel.high || 0) + (s.byLevel.very_high || 0), 'high caution reports'],
      [s.topSignals.length ? s.topSignals[0].count : 0, 'top signal count'],
    ]) {
      const div = el('div', null, 'stat');
      div.append(el('strong', String(num)), el('span', label));
      box.appendChild(div);
    }
  } catch {
    $('stats').replaceChildren(el('p', 'Stats load panna mudiyala. Konjam wait panni page refresh pannu.', 'hint'));
  }
}

async function loadReports(reset = false) {
  if (reset) reportOffset = 0;
  const q = encodeURIComponent($('searchQ').value.trim());
  const risk = encodeURIComponent($('searchRisk').value);
  const list = $('reportList');
  if (reset) list.replaceChildren(el('li', 'Loading...', 'hint'));
  try {
    const data = await api('/api/reports?q=' + q + '&risk=' + risk + '&limit=' + REPORT_PAGE + '&offset=' + reportOffset);
    if (reset) list.replaceChildren();
    $('reportEmpty').textContent = data.total === 0
      ? 'Innum approved reports illa. First check panni, venum-na report save pannu.'
      : data.total + ' approved report(s). Ellame user-reported, unverified.';
    for (const r of data.reports) {
      const li = el('li');
      li.append(
        el('span', LEVEL_SHORT[r.level] + ' · ' + r.score + '/100', 'badge ' + r.level),
        el('strong', ' ' + (r.companyLabel || '(company name sollala)') + ' · ' + r.category),
        el('p', new Date(r.createdAt).toLocaleString('en-IN') + ' · ' + r.note, 'hint')
      );
      if (r.summary) li.appendChild(el('p', r.summary));
      if (r.signals.length) li.appendChild(el('p', 'Signals: ' + r.signals.join(', '), 'hint'));
      list.appendChild(li);
    }
    $('retryReportsBtn').classList.add('hidden');
    reportOffset += data.reports.length;
    $('loadMoreBtn').classList.toggle('hidden', reportOffset >= data.total);
  } catch {
    $('reportEmpty').textContent = 'Reports load panna mudiyala. Konjam wait panni retry pannu.';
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

// ---------- wiring ----------
document.addEventListener('DOMContentLoaded', async () => {
  $('message').addEventListener('input', updateCount);
  $('checkBtn').addEventListener('click', runCheck);
  $('saveBtn').addEventListener('click', saveReport);
  $('sampleRisky').addEventListener('click', () => setSample(
    'Congratulations! You are selected for our internship through your college. This is mandatory. ' +
    'Registration fee Rs 1594 only. Final day to register, pay now via UPI QR code. ' +
    'Stipend guaranteed job. Contact on WhatsApp only.'));
  $('sampleSafe').addEventListener('click', () => setSample(
    'Hello, thank you for applying for the Web Development Intern role on our careers page. ' +
    'Your interview is scheduled next week. There is no fee for this internship. ' +
    'Details are on our official website. Duration: 3 months, mentor assigned.'));
  $('sampleCritical').addEventListener('click', () => setSample(
    'Download the APK from this link and install the app to start. ' +
    'Share your OTP and Aadhaar card details for verification. AnyDesk install pannunga.'));
  $('shareWhatsAppBtn').addEventListener('click', () => {
    if (!lastCheck) return;
    window.open('https://wa.me/?text=' + encodeURIComponent(resultSummary()), '_blank', 'noopener');
  });
  $('copyResultBtn').addEventListener('click', async () => {
    if (!lastCheck) return;
    try {
      await navigator.clipboard.writeText(resultSummary());
      $('shareMsg').textContent = 'Summary copy aachu. Paste panni share pannu.';
    } catch {
      $('shareMsg').textContent = resultSummary();
    }
  });
  $('shareResultBtn').addEventListener('click', async () => {
    if (!lastCheck) return;
    if (navigator.share) {
      try { await navigator.share({ title: 'OfferCheck result', text: resultSummary(), url: location.origin + '/' }); }
      catch { /* user cancelled share */ }
    } else {
      $('shareMsg').textContent = 'Indha browser-la direct share illa. WhatsApp / copy use pannu.';
    }
  });
  $('sendResultFeedbackBtn').addEventListener('click', async () => {
    const text = $('resultFeedbackText').value.trim();
    if (!text) { $('resultFeedbackMsg').textContent = 'Enna wrong nu ezhudhu.'; return; }
    if (await sendFeedback('result_wrong', text, $('resultFeedbackMsg'), $('sendResultFeedbackBtn'))) {
      $('resultFeedbackText').value = '';
    }
  });
  $('helpfulBtn').addEventListener('click', () =>
    sendFeedback('helpful', 'Result helpful-a irundhuchu.', $('resultFeedbackMsg'), $('helpfulBtn')));
  $('sendGeneralFeedbackBtn').addEventListener('click', async () => {
    const text = $('generalFeedbackText').value.trim();
    if (!text) { $('generalFeedbackMsg').textContent = 'Feedback ezhudhu.'; return; }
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
        $('copyMsg').textContent = 'Copied. Paste panni anupu.';
      } catch {
        $(btn.dataset.copy).select();
        $('copyMsg').textContent = 'Text select panniten — Ctrl+C / long-press copy pannu.';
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
      $('accountMsg').textContent = 'Account delete aachu.';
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
});
