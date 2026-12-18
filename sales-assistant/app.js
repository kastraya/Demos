const TODAY = new Date();
const daysAgo = n => (n == null ? '' : fmtDate(new Date(TODAY - n * 864e5)));

const SEED = [
  { id: 1, name: 'Maja Novak', company: 'Bistro Zelena', email: 'maja@bistro-zelena.example', status: 'New', ago: null, count: 0, notes: 'Asked about costs at the trade fair', subject: '' },
  { id: 2, name: 'Tom Reyes', company: 'Reyes Logistics', email: 'tom@reyeslog.example', status: 'Contacted', ago: 8, count: 1, notes: 'Warehouse roof 800 m2, wants the payback period', subject: 'Solar for your warehouse' },
  { id: 3, name: 'Ana Kos', company: 'Kos Bakery', email: 'ana@kosbakery.example', status: 'Interested', ago: 2, count: 1, notes: 'Wants a site survey in January', subject: 'Your free site survey' },
  { id: 4, name: 'Luka Horvat', company: 'Horvat Print', email: 'luka@horvatprint.example', status: 'Won', ago: 17, count: 2, notes: 'Signed', subject: 'Contract' },
  { id: 5, name: 'Sara Lee', company: 'Lee Dental', email: 'sara@leedental.example', status: 'Contacted', ago: 28, count: 3, notes: 'No reply three times', subject: 'Checking in' },
  { id: 6, name: 'Jon Pike', company: 'Pike Garage', email: 'jon@pikegarage.example', status: 'Do not contact', ago: 47, count: 1, notes: 'Asked us to stop', subject: '' },
  { id: 7, name: 'Eva Zupan', company: 'Zupan Hotel', email: '', status: 'New', ago: null, count: 0, notes: 'Met at an event, no email yet', subject: '' },
  { id: 8, name: 'Marko Petek', company: 'Petek Farms', email: 'marko@petekfarms.example', status: 'Interested', ago: 6, count: 1, notes: 'Barn roof, asked about EU subsidies', subject: 'Solar for Petek Farms' },
];

let leads, drafts, sent, due;
const NEVER = ['Won', 'Lost', 'Do not contact'];

function reset() {
  leads = SEED.map(l => ({ ...l, last: daysAgo(l.ago) }));
  drafts = []; sent = 0; due = new Map();
  $('#log').textContent = '';
  log('Connected to sheet "Prospects 2026" (8 rows)');
  render();
}

function log(msg) {
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const line = h('div', {}, h('span', { class: 't' }, t), msg);
  $('#log').append(line);
  $('#log').scrollTop = 1e6;
}

function rules() { return { days: +$('#r-days').value, max: +$('#r-max').value, tone: $('#r-tone').value }; }

function check(l, r) {
  if (NEVER.includes(l.status)) return [false, 'Status: ' + l.status];
  if (!l.email) return [false, 'No email address'];
  if (l.count >= r.max) return [false, `Already followed up ${l.count}×`];
  if (!l.last) return [true, 'Never contacted'];
  const d = Math.round((TODAY - new Date(l.last)) / 864e5);
  if (d < r.days) return [false, `Contacted ${d} day${d === 1 ? '' : 's'} ago`];
  return [true, `${d} days since last contact`];
}

function statusPill(s) {
  const cls = { New: 'brand', Contacted: '', Interested: 'ok', Won: 'ok', Lost: 'bad', 'Do not contact': 'bad' }[s] || '';
  return h('span', { class: 'pill ' + cls }, s);
}

function render(flashId) {
  const r = rules();
  $('#r-days-v').textContent = r.days + ' days';
  $('#r-max-v').textContent = r.max + ' follow-ups';
  const t = $('#sheet');
  t.textContent = '';
  t.append(h('tr', {}, ['Name', 'Company', 'Status', 'Last contact', '#', 'Follow-up?'].map(x => h('th', {}, x))));
  for (const l of leads) {
    const d = due.get(l.id);
    const tr = h('tr', { class: (d && d[0] ? 'hl' : '') + (flashId === l.id ? ' flash' : '') },
      h('td', {}, h('b', {}, l.name), h('div', { class: 'small muted' }, l.email || '—')),
      h('td', {}, l.company),
      h('td', {}, statusPill(l.status)),
      h('td', {}, l.last || '—'),
      h('td', { class: 'num' }, l.count),
      h('td', { class: 'small' }, d ? h('span', { class: 'pill ' + (d[0] ? 'warn' : '') }, d[1]) : h('span', { class: 'muted' }, 'not scanned')));
    t.append(tr);
  }
  $('#s-total').textContent = leads.length;
  $('#s-due').textContent = [...due.values()].filter(x => x[0]).length;
  $('#s-pending').textContent = drafts.filter(d => d.state === 'pending').length;
  $('#s-sent').textContent = sent;
  $('#draft').disabled = ![...due.entries()].some(([id, x]) => x[0] && !drafts.find(d => d.id === id && d.state !== 'rejected'));
  $('#send').disabled = !drafts.some(d => d.state === 'approved');
  renderQueue();
}

function scan() {
  const r = rules();
  due = new Map(leads.map(l => [l.id, check(l, r)]));
  const n = [...due.values()].filter(x => x[0]).length;
  log(`Scanned ${leads.length} rows: ${n} need a follow-up (rule: ${r.days} days, max ${r.max})`);
  render();
}

function writeEmail(l, tone) {
  const first = l.name.split(' ')[0];
  const hi = tone === 'Formal' ? `Dear ${l.name},` : `Hi ${first},`;
  const sign = tone === 'Formal' ? 'Kind regards,\nAlex Morgan\nNorthwind Solar' : 'Best,\nAlex';
  const topics = {
    1: ['Costs for Bistro Zelena', 'Thanks for stopping by our stand at the trade fair. You asked about costs: for a restaurant roof like yours, most of our clients start with a free 20-minute site survey so we can give you a real number instead of a guess.'],
    2: ['Re: Solar for your warehouse', 'Following up on the payback question for your 800 m² warehouse roof. I can put together a one-page payback estimate from your last 12 months of electricity bills.'],
    8: ['Re: Solar for Petek Farms', 'You asked about EU subsidies for the barn roof. I have put the current options on one page and can walk you through which ones fit a farm your size.'],
  };
  const [subject, para] = topics[l.id] || [`Quick follow-up for ${l.company}`, `Just following up on our last conversation. ${l.notes}.`];
  const ask = tone === 'Short and direct' ? 'Would Tuesday or Thursday work for a 20-minute call?' : 'Would a short call next week suit you? Just reply with a day and time that works.';
  const body = tone === 'Short and direct' ? `${hi}\n\n${para.split('. ')[0]}.\n\n${ask}\n\n${sign}` : `${hi}\n\n${para}\n\n${ask}\n\n${sign}`;
  return { subject, body };
}

async function makeDrafts() {
  $('#draft').disabled = true;
  const r = rules();
  const todo = leads.filter(l => due.get(l.id)?.[0] && !drafts.find(d => d.id === l.id && d.state !== 'rejected'));
  log(`AI is writing ${todo.length} personalised draft(s) in a ${r.tone.toLowerCase()} tone…`);
  for (const l of todo) {
    const e = writeEmail(l, r.tone);
    const d = { id: l.id, to: l.email, name: l.name, reason: due.get(l.id)[1], subject: e.subject, body: e.body, state: 'pending', typing: true };
    drafts.push(d);
    renderQueue();
    await typeInto($(`#body-${l.id}`), e.body, 6);
    d.typing = false;
    log(`Draft ready for ${l.name}`);
  }
  render();
}

function renderQueue() {
  const q = $('#queue');
  const visible = drafts.filter(d => d.state !== 'sent');
  if (!visible.length) {
    if (!q.querySelector('.empty')) { q.textContent = ''; q.append(h('div', { class: 'empty' }, drafts.length ? 'All approved drafts were sent.' : 'No drafts yet. Find follow-ups, then let the AI write them.')); }
    return;
  }
  for (const d of visible) {
    let card = $(`#draft-${d.id}`);
    if (!card) {
      card = h('div', { class: 'draft', id: `draft-${d.id}` });
      if (q.querySelector('.empty')) q.textContent = '';
      q.append(card);
    }
    if (d.typing) {
      if (!card.childElementCount) card.append(head(d), h('div', { class: 'small' }, h('b', {}, 'Subject: '), d.subject), h('pre', { id: `body-${d.id}` }));
      continue;
    }
    card.textContent = '';
    card.append(head(d));
    if (d.editing) {
      const subj = h('input', { value: d.subject, style: 'width:100%;margin:8px 0' });
      const body = h('textarea', { rows: 8 });
      body.value = d.body;
      card.append(subj, body, h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { class: 'btn primary sm', onclick: () => { d.subject = subj.value; d.body = body.value; d.editing = false; d.state = 'approved'; log(`Edited and approved: ${d.name}`); render(); } }, 'Save and approve'),
        h('button', { class: 'btn sm', onclick: () => { d.editing = false; render(); } }, 'Cancel')));
    } else {
      card.append(h('div', { class: 'small' }, h('b', {}, 'Subject: '), d.subject), h('pre', {}, d.body));
      if (d.state === 'pending') {
        card.append(h('div', { class: 'row' },
          h('button', { class: 'btn ok sm', onclick: () => { d.state = 'approved'; log(`Approved: ${d.name}`); render(); } }, 'Approve'),
          h('button', { class: 'btn sm', onclick: () => { d.editing = true; render(); } }, 'Edit'),
          h('button', { class: 'btn danger sm', onclick: () => { d.state = 'rejected'; log(`Rejected: ${d.name}`); card.parentNode.removeChild(card); render(); } }, 'Reject')));
      } else if (d.state === 'approved') {
        card.append(h('div', { class: 'row' }, h('span', { class: 'pill ok' }, '✓ Approved, ready to send'),
          h('button', { class: 'btn sm', onclick: () => { d.state = 'pending'; render(); } }, 'Undo')));
      }
    }
  }
  for (const d of drafts) if (d.state === 'rejected' || d.state === 'sent') { const c = $(`#draft-${d.id}`); if (c) c.parentNode.removeChild(c); }
}

function head(d) {
  return h('div', { class: 'row' }, h('b', {}, `To: ${d.name}`), h('span', { class: 'muted small' }, d.to),
    h('span', { class: 'pill warn' }, d.reason), h('span', { style: 'flex:1' }),
    h('span', { class: 'pill ' + (d.state === 'approved' ? 'ok' : 'brand') }, d.state === 'approved' ? 'Approved' : 'Waiting for you'));
}

async function sendApproved() {
  const list = drafts.filter(d => d.state === 'approved');
  for (const d of list) {
    const l = leads.find(x => x.id === d.id);
    log(`Sending "${d.subject}" to ${d.to}…`);
    await sleep(450);
    d.state = 'sent'; sent++;
    l.last = fmtDate(TODAY); l.count += 1; l.subject = d.subject;
    if (l.status === 'New') l.status = 'Contacted';
    due.set(l.id, [false, 'Contacted 0 days ago']);
    log(`Sheet updated: ${l.name} → last contact ${l.last}, follow-ups ${l.count}`);
    render(l.id);
  }
  toast(`${list.length} email(s) sent and the sheet updated`);
}

$('#scan').addEventListener('click', scan);
$('#draft').addEventListener('click', makeDrafts);
$('#send').addEventListener('click', sendApproved);
$('#reset').addEventListener('click', reset);
['#r-days', '#r-max', '#r-tone'].forEach(s => $(s).addEventListener('input', () => { if (due.size) scan(); else render(); }));
reset();
