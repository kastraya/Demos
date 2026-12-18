const CFG = {
  product_id: 'team-leadership', version: '1.0', index_name: 'Leadership Index',
  bands: [{ min: 0, label: 'Emerging' }, { min: 45, label: 'Developing' }, { min: 65, label: 'Established' }, { min: 82, label: 'Advanced' }],
  sections: [
    { id: 'communication', title: 'Communication', weight: 0.35, advice: 'Hold a 15-minute weekly check-in with each direct report and end it with one agreed action.' },
    { id: 'delegation', title: 'Delegation', weight: 0.35, advice: 'Choose one recurring task this month, write a one-page handover, and review it after two weeks instead of daily.' },
    { id: 'feedback', title: 'Feedback', weight: 0.30, advice: 'Use the situation-behaviour-impact format and give one specific piece of positive feedback each week.' },
  ],
  questions: [
    { id: 'q1', section: 'communication', type: 'rating', text: 'I explain the reasons behind decisions to my team.' },
    { id: 'q2', section: 'communication', type: 'choice', text: 'How often do you hold one-to-ones?', options: { Weekly: 100, 'Every two weeks': 75, Monthly: 40, Rarely: 0 } },
    { id: 'q3', section: 'delegation', type: 'situational', text: 'A team member is behind on a delegated task two days before the deadline. What do you do first?',
      options: { 'Take the task back and finish it yourself': 10, 'Ask what is blocking them and agree a plan': 100, 'Remind them of the deadline by email': 40, 'Wait and see': 0 } },
    { id: 'q4', section: 'delegation', type: 'rating', text: 'I give people authority, not just tasks.' },
    { id: 'q5', section: 'delegation', type: 'rating', text: 'I let people solve problems their own way.' },
    { id: 'q6', section: 'feedback', type: 'rating', text: 'I give feedback within a week of the event.' },
    { id: 'q7', section: 'feedback', type: 'rating', text: 'I ask my team for feedback on my own leadership.' },
    { id: 'q8', section: 'feedback', type: 'open', text: 'What is one practice that has helped you give better feedback?', kb: true },
  ],
};
const SAMPLE = { q1: 4, q2: 'Monthly', q3: 'Take the task back and finish it yourself', q4: 2, q5: 3, q6: 4, q7: 5,
  q8: 'I write my feedback down first and send it to Mark at mark.j@example.com, then say it face to face within two days.' };
const PREVIOUS = { date: '2026-06-12', index: 41.2, sections: { communication: 45, delegation: 22.5, feedback: 62.5 } };

let KB = [
  { id: 'k1', section: 'delegation', text: 'Before handing a task over, I ask the person to explain back what "done" looks like.', state: 'approved' },
  { id: 'k2', section: 'communication', text: 'I end every team meeting by writing the three decisions in the chat.', state: 'approved' },
  { id: 'k3', section: 'delegation', text: 'I keep a "could someone else do this?" list and move one item a week. Ask [name] for the template at [email].', state: 'pending' },
  { id: 'k4', section: 'feedback', text: 'ok thanks', state: 'rejected', why: 'too short to be useful' },
];

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g, URL_ = /https?:\/\/\S+|www\.\S+/g, PHONE = /\+?\d[\d\s().-]{7,}\d/g, NAME = /\b(to|with|from|call|ask|tell)\s+([A-Z][a-z]+)\b/g;
const anonymise = t => t.replace(EMAIL, '[email]').replace(URL_, '[link]').replace(PHONE, '[phone]').replace(NAME, '$1 [name]');
const band = v => CFG.bands.filter(b => v >= b.min).pop().label;

function buildForm() {
  const f = $('#form');
  CFG.questions.forEach((q, i) => {
    const sec = CFG.sections.find(s => s.id === q.section).title;
    const box = h('div', { class: 'q' }, h('div', { class: 'sec' }, `${i + 1} · ${sec}`), h('div', { class: 't' }, q.text));
    if (q.type === 'rating') {
      box.append(h('div', { class: 'opts scale' }, [1, 2, 3, 4, 5].map(v => h('label', {}, h('input', { type: 'radio', name: q.id, value: v }), v))),
        h('div', { class: 'small muted', style: 'margin-top:4px' }, '1 = never · 5 = always'));
    } else if (q.type === 'open') {
      box.append(h('textarea', { name: q.id, rows: 3, style: 'font-family:inherit;font-size:14px', placeholder: 'Optional. Shared anonymously with other participants if approved.' }));
    } else {
      box.append(h('div', { class: 'opts' }, Object.keys(q.options).map(o => h('label', {}, h('input', { type: 'radio', name: q.id, value: o }), o))));
    }
    f.append(box);
  });
}

function answers() {
  const fd = new FormData($('#form')), a = {};
  for (const q of CFG.questions) { const v = fd.get(q.id); if (v) a[q.id] = q.type === 'rating' ? +v : v; }
  return a;
}

function score(a) {
  const per = Object.fromEntries(CFG.sections.map(s => [s.id, []]));
  for (const q of CFG.questions) {
    if (q.type === 'open' || a[q.id] == null) continue;
    per[q.section].push(q.type === 'rating' ? (a[q.id] - 1) / 4 * 100 : q.options[a[q.id]]);
  }
  const sections = CFG.sections.map(s => { const v = per[s.id].reduce((x, y) => x + y, 0) / per[s.id].length; return { ...s, score: Math.round(v * 10) / 10 }; });
  const index = Math.round(sections.reduce((t, s) => t + s.score * s.weight, 0) * 10) / 10;
  return { sections, index };
}

function gauge(v) {
  const r = 70, c = 2 * Math.PI * r;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', 180); svg.setAttribute('height', 180); svg.setAttribute('viewBox', '0 0 180 180');
  const mk = (stroke, dash) => { const e = document.createElementNS(ns, 'circle'); Object.entries({ cx: 90, cy: 90, r, fill: 'none', stroke, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-dasharray': dash, transform: 'rotate(-90 90 90)' }).forEach(([k, x]) => e.setAttribute(k, x)); return e; };
  svg.append(mk('#eef1f5', `${c} ${c}`));
  const arc = mk('url(#g)', `0 ${c}`);
  const defs = document.createElementNS(ns, 'defs');
  defs.innerHTML = '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#2f5bea"/><stop offset="1" stop-color="#7a5af8"/></linearGradient>';
  svg.append(defs, arc);
  arc.style.transition = 'stroke-dasharray 1.2s cubic-bezier(.2,.8,.2,1)';
  requestAnimationFrame(() => requestAnimationFrame(() => arc.setAttribute('stroke-dasharray', `${c * v / 100} ${c}`)));
  return h('div', { class: 'gauge' }, svg, h('div', { class: 'val' }, h('b', {}, v), h('span', { class: 'small muted' }, 'of 100')));
}

async function showReport() {
  const a = answers();
  const missing = CFG.questions.filter(q => q.type !== 'open' && a[q.id] == null);
  if (missing.length) { toast(`Please answer question ${CFG.questions.indexOf(missing[0]) + 1}`); return; }
  const r = score(a);
  if (a.q8 && a.q8.trim()) {
    const clean = anonymise(a.q8);
    const bad = clean.split(/\s+/).length < 5;
    KB.unshift({ id: 'k' + Date.now(), section: 'feedback', text: clean, state: bad ? 'rejected' : 'pending', why: bad ? 'too short' : '', fresh: true });
    renderKB();
  }
  $$('.tabs button').find(b => b.dataset.tab === 'report').click();
  $('#report-empty').hidden = true;
  window.scrollTo(0, 0);
  const R = $('#report'); R.hidden = false; R.textContent = '';
  const sorted = [...r.sections].sort((x, y) => y.score - x.score);
  const n = Math.max(1, Math.floor(sorted.length / 2));
  const strengths = sorted.slice(0, n), dev = sorted.slice(n).reverse();
  const tips = KB.filter(k => k.state === 'approved' && dev.some(d => d.id === k.section)).slice(0, 2);
  const deltaIdx = Math.round((r.index - PREVIOUS.index) * 10) / 10;

  const head = h('div', { class: 'card' },
    h('div', { class: 'row', style: 'justify-content:space-between' },
      h('div', {}, h('div', { class: 'small muted' }, 'Personal report · Team Leadership Index v1.0'), h('h1', {}, 'Alex Morgan'),
        h('div', { class: 'small muted' }, `Completed ${fmtDate(new Date())} · Previous assessment ${PREVIOUS.date}`)),
      h('div', { class: 'row no-print' }, h('button', { class: 'btn primary', onclick: () => window.print() }, '⬇ Download PDF'),
        h('button', { class: 'btn', onclick: () => toast('In the full build the PDF is emailed automatically') }, '✉ Email it to me'))));
  const top = h('div', { class: 'grid', style: 'grid-template-columns:220px 1fr;margin-top:18px' },
    h('div', { class: 'card', style: 'text-align:center' }, gauge(r.index), h('div', { style: 'margin-top:6px' }, h('span', { class: 'pill brand' }, band(r.index))),
      h('div', { class: 'delta ' + (deltaIdx >= 0 ? 'up' : 'down'), style: 'margin-top:8px' }, `${deltaIdx >= 0 ? '▲ +' : '▼ '}${deltaIdx} since June`)),
    h('div', { class: 'card' }, h('h2', {}, 'Section ratings'),
      r.sections.map(s => {
        const d = Math.round((s.score - PREVIOUS.sections[s.id]) * 10) / 10;
        const bar = h('div', { class: 'bar' }, h('i'));
        setTimeout(() => { bar.firstChild.style.width = s.score + '%'; }, 60);
        return h('div', { class: 'secrow' }, h('b', {}, s.title), bar, h('div', { class: 'num' }, s.score, ' ', h('span', { class: 'delta ' + (d >= 0 ? 'up' : 'down') }, (d >= 0 ? '+' : '') + d)), h('span', { class: 'pill' }, band(s.score)));
      }),
      h('div', { class: 'small muted' }, `Weights: ${CFG.sections.map(s => `${s.title} ${Math.round(s.weight * 100)}%`).join(' · ')}`)));
  const summary = h('p', {});
  const analysis = h('div', { class: 'card', style: 'margin-top:18px' }, h('h2', {}, 'AI analysis ', h('span', { class: 'pill brand' }, 'written from your answers')), summary,
    h('div', { class: 'grid g2' },
      h('div', {}, h('h3', {}, 'Strengths'), h('ul', {}, strengths.map(s => h('li', {}, `${s.title} (${s.score}): ${explain(s, a, true)}`)))),
      h('div', {}, h('h3', {}, 'Development areas'), h('ul', {}, dev.map(s => h('li', {}, `${s.title} (${s.score}): ${explain(s, a, false)}`))))),
    h('h3', {}, 'Your 30-day plan'),
    h('ol', { class: 'plan' }, dev.map(s => h('li', {}, s.advice)), tips.map(t => h('li', {}, 'From other participants: ', h('i', {}, t.text)))));
  R.append(head, top, analysis);
  await typeInto(summary, `Your ${CFG.index_name} is ${r.index} (${band(r.index)}), up from ${PREVIOUS.index} in June. You are strongest in ${strengths[0].title.toLowerCase()}, and the fastest gains are in ${dev[0].title.toLowerCase()}: one change in how you hand work over would move your overall score more than anything else.`, 5);
}

function explain(s, a, good) {
  const m = {
    communication: good ? 'you explain the reasons behind decisions, which builds trust.' : `one-to-ones happen ${String(a.q2 || '').toLowerCase()}, so problems surface late.`,
    delegation: good ? 'you give people room to own their work.' : (a.q3 && a.q3.startsWith('Take') ? 'when a task slips you take it back, which stops people learning to recover.' : 'authority does not yet move with the tasks you hand over.'),
    feedback: good ? 'you give timely feedback and ask for it in return.' : 'feedback arrives late or only one way.',
  };
  return m[s.id];
}

function renderKB() {
  const box = $('#kb'); box.textContent = '';
  for (const k of KB) {
    const sec = CFG.sections.find(s => s.id === k.section).title;
    const pill = { approved: 'ok', pending: 'warn', rejected: 'bad' }[k.state];
    const item = h('div', { class: 'kb' }, h('div', { class: 'row' }, h('span', { class: 'pill' }, sec), h('span', { class: 'pill ' + pill }, k.state), k.fresh ? h('span', { class: 'pill brand' }, 'from your answer') : null, k.why ? h('span', { class: 'small muted' }, k.why) : null),
      h('div', { style: 'margin:8px 0' }, k.text));
    if (k.state === 'pending') {
      item.append(h('div', { class: 'row' }, h('button', { class: 'btn ok sm', onclick: () => { k.state = 'approved'; renderKB(); toast('Approved: future reports can use this tip'); } }, 'Approve'),
        h('button', { class: 'btn danger sm', onclick: () => { k.state = 'rejected'; renderKB(); } }, 'Reject')));
    }
    box.append(item);
  }
  for (const s of ['approved', 'pending', 'rejected']) $(`#kb-${s}`).textContent = `${KB.filter(k => k.state === s).length} ${s}`;
}

function renderConfig() {
  $('#config').value = JSON.stringify({ ...CFG, sections: CFG.sections.map(({ advice, ...s }) => s) }, null, 2);
  const w = $('#weights'); w.textContent = '';
  CFG.sections.forEach(s => {
    const inp = h('input', { type: 'range', min: 10, max: 60, value: Math.round(s.weight * 100) });
    const lab = h('span', { class: 'small muted' }, `${Math.round(s.weight * 100)}%`);
    inp.addEventListener('input', () => {
      s.weight = +inp.value / 100;
      const tot = CFG.sections.reduce((t, x) => t + x.weight, 0);
      CFG.sections.forEach(x => { x.weight = Math.round(x.weight / tot * 100) / 100; });
      renderConfig();
    });
    w.append(h('label', { class: 'f' }, s.title, inp, lab));
  });
}

$('#anon-in').addEventListener('input', () => { $('#anon-out').textContent = anonymise($('#anon-in').value); });
$('#sample').addEventListener('click', () => {
  for (const [k, v] of Object.entries(SAMPLE)) {
    const el = $(`[name="${k}"][value="${v}"]`) || $(`textarea[name="${k}"]`);
    if (el.tagName === 'TEXTAREA') el.value = v; else el.checked = true;
  }
  toast('Sample answers filled in');
});
$('#submit').addEventListener('click', e => { e.preventDefault(); showReport(); });
tabs($('#root'));
buildForm(); renderKB(); renderConfig();
$('#anon-out').textContent = anonymise($('#anon-in').value);
