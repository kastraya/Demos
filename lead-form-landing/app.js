const sheetRows = [];        // what the Google Sheet holds
const wpLeads = [];          // every lead saved in WordPress first
let lastSubmitted = null;    // to show the duplicate protection
const COLS = ['Time', 'Name', 'Email', 'Phone', 'Company', 'Message'];

function log(msg, kind) {
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const d = h('div', {}, h('span', { class: 't' }, t), msg);
  if (kind === 'bad') d.style.color = '#fca5a5';
  if (kind === 'ok') d.style.color = '#86efac';
  $('#log').append(d); $('#log').scrollTop = 1e6;
}

function renderSheet(flashId) {
  const t = $('#sheet'); t.textContent = '';
  t.append(h('tr', {}, h('th', { class: 'rn' }, ''), COLS.map(c => h('th', {}, c))));
  sheetRows.forEach((r, i) => t.append(h('tr', { class: r.id === flashId ? 'flash' : '' }, h('td', { class: 'rn' }, i + 1),
    h('td', {}, r.time), h('td', {}, r.name), h('td', {}, r.email), h('td', {}, r.phone), h('td', {}, r.company), h('td', {}, r.message.length > 28 ? r.message.slice(0, 28) + '…' : r.message))));
  if (!sheetRows.length) t.append(h('tr', {}, h('td', { class: 'rn' }, 1), h('td', { colspan: 6, class: 'muted' }, 'Empty sheet')));
  $('#sheet-count').textContent = `${sheetRows.length} row${sheetRows.length === 1 ? '' : 's'}`;
  const pending = wpLeads.filter(l => l.status === 'pending').length;
  $('#retry').disabled = !pending;
  $('#retry').textContent = pending ? `Run hourly retry now (${pending} waiting)` : 'Run hourly retry now';
}

function showMail(l, inSheet) {
  const m = $('#mail'); m.textContent = '';
  m.append(h('div', { class: 'mail' },
    h('div', { class: 'm-h' }, `To: you@clearpath.example · Reply-To: ${l.name} <${l.email}>`, h('br'), h('b', {}, `New lead: ${l.name}`)),
    h('pre', {}, `Name: ${l.name}\nEmail: ${l.email}\nPhone: ${l.phone || '—'}\nCompany: ${l.company || '—'}\nMessage: ${l.message || '—'}\nPage: /consulting\n\n${inSheet ? '✓ Added to your Google Sheet.' : '⚠ Not in the Google Sheet yet (retrying every hour). The lead is saved in WordPress under Leads.'}`)));
}

function sendToSheet(l) {
  if ($('#down').checked) return false;
  if (sheetRows.some(r => r.id === l.id)) { log(`Sheet: lead ${l.id.slice(0, 8)} already there, duplicate ignored`, 'ok'); return true; }
  sheetRows.push({ ...l, time: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) });
  renderSheet(l.id);
  return true;
}

$('#form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const err = $('#err'); err.textContent = '';
  const btn = $('#form button'); btn.disabled = true; btn.textContent = 'Sending…';
  await sleep(500);
  btn.disabled = false; btn.textContent = 'Request a free consultation';
  if ($('#bot').checked || f.get('website')) {
    log('Spam bot detected (hidden field filled in / submitted in under 3 s). Shown a normal thank-you, nothing saved.', 'bad');
    toast('Bot got a fake "thank you". Nothing was saved.');
    return;
  }
  const l = { name: (f.get('name') || '').trim(), email: (f.get('email') || '').trim(), phone: (f.get('phone') || '').replace(/[^0-9+()\-\s]/g, ''), company: (f.get('company') || '').trim(), message: (f.get('message') || '').trim() };
  if (!l.name) { err.textContent = 'Please enter your name.'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email)) { err.textContent = 'Please enter a valid email address.'; return; }
  if (!f.get('consent')) { err.textContent = 'Please tick the consent box.'; return; }
  const key = JSON.stringify(l);
  if (lastSubmitted && lastSubmitted.key === key) {
    log('Same visitor pressed submit again: sending the same lead ID, so the sheet will not duplicate it.');
    l.id = lastSubmitted.id;
  } else {
    l.id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    lastSubmitted = { key, id: l.id };
    wpLeads.push({ ...l, status: 'pending' });
    log(`Saved in WordPress (Leads): ${l.name}`);
  }
  const ok = sendToSheet(l);
  const w = wpLeads.find(x => x.id === l.id);
  w.status = ok ? 'sent' : 'pending';
  if (ok) log(`Google Sheet: row added for ${l.name}`, 'ok');
  else log('Google Sheet did not answer. Lead kept as "pending"; the plugin retries every hour.', 'bad');
  showMail(l, ok);
  log(`Email sent to you@clearpath.example (${ok ? 'in sheet' : 'sheet pending'})`);
  renderSheet(l.id);
  const form = $('#lead');
  const thanks = h('div', { style: 'padding:30px 10px;text-align:center' }, h('div', { style: 'font-size:34px' }, '✓'), h('b', {}, 'Thanks! We will get back to you within one working day.'),
    h('div', { style: 'margin-top:14px' }, h('button', { class: 'btn sm', onclick: () => { thanks.parentNode.removeChild(thanks); $('#form').hidden = false; } }, 'Back to the form (demo)')));
  $('#form').hidden = true; form.append(thanks);
});

$('#retry').addEventListener('click', () => {
  if ($('#down').checked) { log('Retry: Google still down. Will try again next hour.', 'bad'); return; }
  wpLeads.filter(l => l.status === 'pending').forEach(l => { if (sendToSheet(l)) { l.status = 'sent'; log(`Retry: ${l.name} added to the sheet`, 'ok'); } });
  renderSheet();
});

$('#fill').addEventListener('click', () => {
  const F = $('#form').elements;
  F.name.value = 'Ana Kos'; F.email.value = 'ana@kosbakery.example'; F.phone.value = '+386 40 123 456';
  F.company.value = 'Kos Bakery'; F.message.value = 'We want to open a second shop next year and need help with pricing.'; F.consent.checked = true;
  if ($('#form').hidden) { const t = $('#lead > div:last-child'); if (t) t.parentNode.removeChild(t); $('#form').hidden = false; }
});
$('#down').addEventListener('change', e => log(e.target.checked ? 'Simulating a Google outage' : 'Google is back'));

sheetRows.push({ id: 'seed1', time: '16/12/2026, 09:12', name: 'Marko Petek', email: 'marko@petekfarms.example', phone: '+386 41 555 010', company: 'Petek Farms', message: 'Need a pricing review for farm shop' });
wpLeads.push({ id: 'seed1', status: 'sent' });
renderSheet();
log('Form connected to Google Sheet "Leads" and email alerts');
