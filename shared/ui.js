// Small helpers shared by the demos. Text from inputs is always set with textContent, never innerHTML.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function toast(msg) {
  let t = $('.toast');
  if (!t) { t = h('div', { class: 'toast' }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function typeInto(el, text, speed = 8) {
  el.classList.add('typing');
  el.textContent = '';
  for (let i = 0; i < text.length; i += 3) { el.textContent = text.slice(0, i + 3); await sleep(speed); }
  el.classList.remove('typing');
}

function tabs(root) {
  const btns = $$('.tabs button', root);
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.classList.toggle('on', x === b));
    $$('[data-pane]', root).forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; });
  }));
}

function download(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.parentNode.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fmtDate(d) { return d.toISOString().slice(0, 10); }
