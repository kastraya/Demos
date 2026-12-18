const S = {
  version: '2026-12-17-demo', fx: { USD: 1, EUR: 1.05, CNY: 0.137 }, usableCbm: 58,
  freight: { China: 4200, Vietnam: 3600 }, brokerage: 650, domestic: 900, warehousing: 0.12, buyout: 0.03,
};
const CUSTOMERS = {
  'Customer A': { terms: 'POE', commission: 0.05, delivery: 0, note: 'Port of entry: we pay ocean freight, duty and brokerage' },
  'Customer B': { terms: 'FOB', commission: 0, delivery: 0, note: 'FOB: customer pays freight and duty' },
  'Customer C': { terms: 'DDP', commission: 0.03, delivery: 0.35, note: 'Delivered to their warehouse, +0.35/unit labelling' },
};
const TARIFFS = [
  ['Ceramic mugs', 'China', '6912.00.4810', 0.10, 0.25, true],
  ['Ceramic mugs', 'Vietnam', '6912.00.4810', 0.10, 0, true],
  ['Glass candle holders', 'China', '7013.99.9000', 0.072, 0.25, true],
  ['Glass candle holders', 'Vietnam', '7013.99.9000', 0.072, 0, false],
  ['Cotton cushions', 'China', '9404.90.2000', 0.06, 0.075, true],
].map(([category, origin, hts, duty, extra, confirmed]) => ({ category, origin, hts, duty, extra, confirmed }));
const QUOTES = {
  A: [
    { sku: 'MG-101', desc: 'Stoneware mug 350 ml, speckled', category: 'Ceramic mugs', origin: 'China', cost: 1.85, cur: 'USD', upc: 24, dims: [48, 32, 30] },
    { sku: 'MG-102', desc: 'Stoneware mug 450 ml, glazed', category: 'Ceramic mugs', origin: 'China', cost: 2.10, cur: 'USD', upc: 24, dims: [52, 34, 32] },
    { sku: 'CH-201', desc: 'Ribbed glass candle holder', category: 'Glass candle holders', origin: 'China', cost: 1.40, cur: 'USD', upc: 36, dims: [50, 40, 35] },
    { sku: 'CU-301', desc: 'Cotton cushion 45×45', category: 'Cotton cushions', origin: 'China', cost: 3.60, cur: 'USD', upc: 10, dims: [60, 45, 40] },
  ],
  B: [
    { sku: 'VN-MG-1', desc: 'Hand-glazed mug 400 ml', category: 'Ceramic mugs', origin: 'Vietnam', cost: 1.95, cur: 'USD', upc: 24, dims: [50, 33, 31] },
    { sku: 'VN-CH-2', desc: 'Smoked glass candle holder', category: 'Glass candle holders', origin: 'Vietnam', cost: 1.30, cur: 'USD', upc: 36, dims: [50, 40, 35] },
    { sku: 'VN-XX-3', desc: 'Rattan tray (new item)', category: '', origin: 'Vietnam', cost: 4.20, cur: 'USD', upc: 12, dims: [55, 40, 30] },
    { sku: 'VN-MG-4', desc: 'Espresso cup 90 ml', category: 'Ceramic mugs', origin: 'Vietnam', cost: null, cur: 'USD', upc: 48, dims: [40, 30, 25] },
  ],
};
const COLORS = { product: '#2f5bea', ocean: '#7a5af8', duty: '#e5484d', brokerage: '#f59e0b', domestic: '#10b981', buyout: '#64748b', other: '#06b6d4' };
const LABELS = { product: 'Product', ocean: 'Ocean freight', duty: 'Duty + tariffs', brokerage: 'Brokerage + port', domestic: 'Domestic', buyout: 'Buyout', other: 'Warehouse + delivery' };

let items = QUOTES.A, rows = [], selected = null;

const money = v => '$' + v.toFixed(2);
const pct = v => (v * 100).toFixed(1) + '%';
const priceFor = (landed, m, c) => Math.round(landed / (1 - m - c) * 100) / 100;
const marginAt = (landed, p, c) => (p - landed - p * c) / p;

function inputs() {
  const c = CUSTOMERS[$('#customer').value];
  return { ...c, name: $('#customer').value, margin: +$('#margin').value / 100, ff: 1 + +$('#freight').value / 100, origin: $('#origin').value, pays: c.terms !== 'FOB' ? 1 : 0 };
}

function cost(it, inp) {
  const origin = inp.origin || it.origin, flags = [];
  const t = TARIFFS.find(x => x.category.toLowerCase() === (it.category || '').toLowerCase() && x.origin === origin);
  if (it.cost == null) flags.push('Missing manufacturer cost');
  if (!it.upc || !it.dims) flags.push('Missing carton size');
  if (inp.pays) {
    if (!it.category) flags.push('Missing product category, so no HTS code or duty');
    else if (!t) flags.push(`No tariff entry for ${it.category} from ${origin}`);
    else if (!t.confirmed) flags.push(`Tariff for ${it.category} from ${origin} NOT CONFIRMED`);
  }
  const priced = !flags.some(f => !f.includes('NOT CONFIRMED'));
  const r = { ...it, origin, flags, priced, final: !flags.length, hts: t ? t.hts : '', duty: t ? t.duty : 0, extra: t ? t.extra : 0 };
  if (!priced) return r;
  const usd = it.cost * S.fx[it.cur], cbm = it.dims.reduce((a, b) => a * b, 1) / 1e6 / it.upc;
  const p = {
    product: usd,
    ocean: cbm * S.freight[origin] * inp.ff / S.usableCbm * inp.pays,
    duty: usd * (r.duty + r.extra) * inp.pays,
    brokerage: cbm * S.brokerage / S.usableCbm * inp.pays,
    domestic: inp.terms === 'DDP' ? cbm * S.domestic / S.usableCbm : 0,
    buyout: usd * S.buyout,
    other: S.warehousing * inp.pays + inp.delivery,
  };
  const landed = Object.values(p).reduce((a, b) => a + b, 0);
  const price = priceFor(landed, inp.margin, inp.commission);
  return Object.assign(r, { parts: p, landed, price, margin: marginAt(landed, price, inp.commission), cbm,
    ladder: [0.2, 0.25, 0.3, 0.35].map(m => priceFor(landed, m, inp.commission)) });
}

function maxCost(r, inp, price) {
  const avail = price * (1 - inp.margin - inp.commission);
  const fixed = r.parts.ocean + r.parts.brokerage + r.parts.domestic + r.parts.other;
  return (avail - fixed) / (1 + (r.duty + r.extra) * inp.pays + S.buyout) / S.fx[r.cur];
}

function render() {
  const inp = inputs();
  $('#m-v').textContent = Math.round(inp.margin * 100) + '%';
  $('#f-v').textContent = (inp.ff >= 1 ? '+' : '') + Math.round((inp.ff - 1) * 100) + '%';
  rows = items.map(it => cost(it, inp));
  const t = $('#table'); t.textContent = '';
  t.append(h('thead', {}, h('tr', {}, ['SKU', 'Product', 'Origin', 'Factory', 'Landed', 'Price', 'Margin', '@20%', '@25%', '@30%', '@35%', 'Status'].map((x, i) => h('th', { class: i > 2 && i < 11 ? 'num' : '' }, x)))));
  const tb = h('tbody');
  for (const r of rows) {
    const status = r.final ? h('span', { class: 'pill ok' }, 'OK') : r.priced ? h('span', { class: 'pill warn' }, 'Not final') : h('span', { class: 'pill bad' }, 'Not priced');
    const cells = r.priced ? [money(r.landed), h('b', {}, money(r.price)), pct(r.margin), ...r.ladder.map(money)] : ['—', '—', '—', '—', '—', '—', '—'];
    tb.append(h('tr', { class: selected === r.sku ? 'sel' : '', onclick: () => { selected = r.sku; render(); } },
      h('td', {}, h('b', {}, r.sku)), h('td', {}, r.desc), h('td', {}, r.origin),
      h('td', { class: 'num' }, r.cost == null ? '—' : money(r.cost)), ...cells.map(c => h('td', { class: 'num' }, c)), h('td', {}, status)));
  }
  t.append(tb);
  const priced = rows.filter(r => r.priced);
  $('#s-priced').textContent = `${priced.length}/${rows.length}`;
  $('#s-flag').textContent = rows.filter(r => !r.final).length;
  $('#s-margin').textContent = priced.length ? pct(priced.reduce((a, r) => a + r.margin, 0) / priced.length) : '—';
  $('#s-terms').textContent = inp.terms;
  $('#s-terms-l').textContent = inp.note;
  $('#version').textContent = `Rates version ${S.version}`;
  const fl = $('#flags'); fl.textContent = '';
  const all = rows.flatMap(r => r.flags.map(f => [r.sku, f]));
  if (!all.length) fl.append(h('div', { class: 'small', style: 'color:var(--ok)' }, '✓ Nothing to confirm. All prices are final.'));
  all.forEach(([s, f]) => fl.append(h('div', { class: 'row small', style: 'margin:6px 0' }, h('span', { class: 'pill ' + (f.includes('NOT CONFIRMED') ? 'warn' : 'bad') }, s), f)));
  renderDetail(inp);
}

function renderDetail(inp) {
  const d = $('#detail'); d.textContent = '';
  d.append(h('h2', {}, 'Cost breakdown'));
  const r = rows.find(x => x.sku === selected);
  if (!r) { d.append(h('div', { class: 'empty' }, 'Click a product')); return; }
  d.append(h('div', { class: 'row' }, h('b', {}, `${r.sku} · ${r.desc}`)), h('div', { class: 'small muted' }, `HTS ${r.hts || 'unknown'} · ${r.origin} · ${r.upc} per carton`));
  if (!r.priced) { d.append(h('div', { class: 'empty' }, 'Not priced: ' + r.flags.join('; '))); return; }
  d.append(h('div', { class: 'stack' }, Object.entries(r.parts).filter(([, v]) => v > 0).map(([k, v]) => h('i', { style: `width:${v / r.landed * 100}%;background:${COLORS[k]}`, title: `${LABELS[k]} ${money(v)}` }))),
    h('div', { class: 'legend' }, Object.entries(r.parts).filter(([, v]) => v > 0).map(([k, v]) => h('span', { style: `--c:${COLORS[k]}` }, `${LABELS[k]} ${money(v)}`))),
    h('div', { class: 'kv', style: 'margin-top:12px' }, 'Landed cost / unit', h('span', { class: 'num' }, money(r.landed)),
      `Selling price at ${Math.round(inp.margin * 100)}%`, h('span', { class: 'num' }, money(r.price)),
      'Commission', h('span', { class: 'num' }, money(r.price * inp.commission)),
      'Gross profit / unit', h('span', { class: 'num' }, money(r.price - r.landed - r.price * inp.commission))));
  const offer = h('input', { type: 'number', step: '0.01', value: (Math.ceil(r.price) - 0.01).toFixed(2), style: 'width:110px' });
  const out = h('div', { class: 'answer' });
  const upd = () => {
    const p = +offer.value;
    if (!p) return;
    out.textContent = `At ${money(p)} the gross margin is ${pct(marginAt(r.landed, p, inp.commission))}. To keep ${Math.round(inp.margin * 100)}% at that price, the factory price can be at most ${money(maxCost(r, inp, p))} (quoted ${money(r.cost)}).`;
  };
  offer.addEventListener('input', upd);
  d.append(h('h3', {}, 'What if we offer…'), h('div', { class: 'row' }, offer, h('span', { class: 'small muted' }, 'per unit')), out);
  upd();
}

function ask(text) {
  const t = text.toLowerCase(), a = $('#answer');
  const did = [];
  const cust = t.match(/customer\s+([abc])\b/);
  if (cust) { $('#customer').value = 'Customer ' + cust[1].toUpperCase(); did.push($('#customer').value); }
  const m = t.match(/(\d{1,2})\s*%\s*(gross\s*)?margin|at\s+(\d{1,2})\s*%/);
  if (m) { $('#margin').value = m[1] || m[3]; did.push(`${m[1] || m[3]}% margin`); }
  const f = t.match(/freight\s*(increases?|goes up|\+|up)?\s*(by)?\s*([+-]?\d{1,2})\s*%/);
  if (f) {
    const v = Math.abs(+f[3]) * (t.includes('decreas') || t.includes('down') || f[3].startsWith('-') ? -1 : 1);
    $('#freight').value = v; did.push(`freight ${v >= 0 ? '+' : ''}${v}%`);
  }
  if (t.includes('vietnam') && !t.includes('compare')) { $('#origin').value = 'Vietnam'; did.push('origin Vietnam'); }
  if (t.includes('china') && !t.includes('compare') && !t.includes('vietnam')) { $('#origin').value = 'China'; did.push('origin China'); }
  render();
  const offer = t.match(/\$?\s*(\d+\.\d{2})/), sku = rows.find(r => t.includes(r.sku.toLowerCase()));
  if (t.includes('compare') && t.includes('china') && t.includes('vietnam')) {
    const inp = inputs();
    const lines = items.map(it => { const c = cost(it, { ...inp, origin: 'China' }), v = cost(it, { ...inp, origin: 'Vietnam' }); return `${it.sku}: China ${c.priced ? money(c.landed) : 'n/a'} vs Vietnam ${v.priced ? money(v.landed) : 'n/a'}${v.priced && !v.final ? ' (tariff not confirmed)' : ''}`; });
    a.textContent = 'Landed cost per unit. ' + lines.join(' · ') + (inp.pays ? '' : ` (${inp.name} buys FOB, so freight and duty are theirs and origin barely matters; pick Customer A to see the difference.)`);
    return;
  }
  if (offer && sku && sku.priced) {
    selected = sku.sku; render();
    const inp = inputs();
    a.textContent = t.includes('max') ? `To sell ${sku.sku} at ${money(+offer[1])} with ${Math.round(inp.margin * 100)}% margin, the factory price must be at most ${money(maxCost(sku, inp, +offer[1]))}.`
      : `${sku.sku} at ${money(+offer[1])}: gross margin ${pct(marginAt(sku.landed, +offer[1], inp.commission))} (landed ${money(sku.landed)}).`;
    return;
  }
  a.textContent = did.length ? `Recalculated for ${did.join(', ')}. ${rows.filter(r => !r.final).length} product(s) still need confirmation.` : 'Try: "Cost this for Customer A at 25%", "freight +20%", "compare China vs Vietnam", or "If we offer $4.49 for MG-101, what is our margin?"';
}

function csv(rowsOut) { return rowsOut.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'); }

const HEAD = { sku: ['sku', 'item no', 'item no.', 'item #', 'article', 'model'], desc: ['description', 'product', 'item description', 'name'], category: ['category', 'product group'],
  cost: ['fob price', 'fob price (usd)', 'unit price', 'price', 'cost'], cur: ['currency', 'ccy'], upc: ['pcs/ctn', 'master pack', 'units/carton', 'qty/ctn'],
  size: ['carton size', 'carton size (cm)', 'ctn size'], origin: ['origin', 'country of origin', 'coo'] };
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).map(l => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim()));
  let hi = 0, best = {};
  lines.slice(0, 15).forEach((l, i) => { const m = {}; l.forEach((c, j) => { for (const [k, names] of Object.entries(HEAD)) if (names.includes(c.toLowerCase()) && !(k in m)) m[k] = j; }); if (Object.keys(m).length > Object.keys(best).length) { best = m; hi = i; } });
  if (!('sku' in best) || !('cost' in best)) throw new Error('Could not find SKU and price columns');
  return lines.slice(hi + 1).filter(l => l[best.sku]).map(l => {
    const g = k => (k in best ? l[best[k]] : '');
    const nums = (g('size').match(/[\d.]+/g) || []).map(Number);
    return { sku: g('sku'), desc: g('desc'), category: g('category'), origin: g('origin') || 'China', cost: g('cost') ? +g('cost') : null, cur: (g('cur') || 'USD').toUpperCase(), upc: +g('upc') || null, dims: nums.length >= 3 ? nums.slice(0, 3) : null };
  });
}

Object.keys(CUSTOMERS).forEach(c => $('#customer').append(h('option', {}, c)));
['#customer', '#margin', '#freight', '#origin'].forEach(s => $(s).addEventListener('input', render));
$('#quote').addEventListener('change', () => { items = QUOTES[$('#quote').value]; selected = null; render(); });
$('#ask').addEventListener('submit', e => { e.preventDefault(); ask($('#q').value); });
['Cost this for Customer B at 25%', 'Recalculate if freight increases by 20%', 'Compare China vs Vietnam', 'If we offer $4.49 for MG-101, what is our margin?', 'Max factory cost for MG-102 at $4.99?']
  .forEach(c => $('#chips').append(h('button', { type: 'button', onclick: () => { $('#q').value = c; ask(c); } }, c)));
$('#upload').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { items = parseCsv(await f.text()); selected = null; render(); toast(`Read ${items.length} products from ${f.name}`); }
  catch (err) { toast(err.message); }
});
$('#dl-int').addEventListener('click', () => {
  const inp = inputs();
  download('internal-costing.csv', csv([['SKU', 'Description', 'Origin', 'HTS', 'Factory cost', 'Landed', 'Price', 'Margin', '@20%', '@25%', '@30%', '@35%', 'Flags'],
    ...rows.map(r => [r.sku, r.desc, r.origin, r.hts, r.cost ?? '', r.priced ? r.landed.toFixed(4) : '', r.priced ? r.price : '', r.priced ? r.margin.toFixed(4) : '', ...(r.priced ? r.ladder : ['', '', '', '']), r.flags.join('; ')]),
    [], ['Customer', inp.name], ['Margin', inp.margin], ['Freight factor', inp.ff], ['Rates version', S.version]]));
});
$('#dl-cust').addEventListener('click', () => {
  const ok = rows.filter(r => r.final), later = rows.filter(r => !r.final).map(r => r.sku);
  download('customer-offer.csv', csv([[`Price offer for ${$('#customer').value}`], [], ['SKU', 'Description', 'Unit price (USD)'], ...ok.map(r => [r.sku, r.desc, r.price.toFixed(2)]), ...(later.length ? [[], ['Price to follow: ' + later.join(', ')]] : [])]));
});
selected = 'MG-101';
render();
