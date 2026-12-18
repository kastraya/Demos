const MESSY = {
  md: `# notes
always be careful!!! IMPORTANT!!! never make mistakes.
our shopify token is shpat_FAKEdemoTOKENnotREAL00000000 use it for the api
we sell homeware. prices in EUR.
ALWAYS check the listing. NEVER publish broken listings. IMPORTANT!!!
always be careful!!! IMPORTANT!!! never make mistakes.
` + Array.from({ length: 190 }, (_, i) => `- old rule ${i + 1}: remember to check thing ${i + 1} before step ${i + 1}`).join('\n'),
  settings: JSON.stringify({ permissions: { allow: ['Bash(*)'] }, hooks: { PostToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'python .claude/hooks/check.py' }] }] } }, null, 2),
  mcp: JSON.stringify({ mcpServers: { shop: { type: 'http', url: 'http://shop.example/mcp', headers: { Authorization: 'Bearer shpat_FAKEdemoTOKENnotREAL00000000' } } } }, null, 2),
  skills: '', hook: false,
};
const CLEAN = {
  md: `# Shop catalogue (Linden & Co homeware)

## What this repo is
One JSON file per product in products/, images in images/, licences in images/LICENSES.csv.

## Commands
- Validate all listings: python .claude/hooks/check_listing.py --all
- Publish (asks every time): python scripts/publish.py <sku>

## Listing rules
- Title max 70 characters, brand first, no ALL CAPS or emoji.
- Price in EUR with two decimals; never change a price unless I ask.
- 3 short paragraphs + 5 bullets. No claims the supplier sheet doesn't support.
- Only images with a row in images/LICENSES.csv.

## Working style
- One product at a time; show me the diff.
- Missing supplier data: leave it empty and list it. Don't guess.`,
  settings: JSON.stringify({
    $schema: 'https://json.schemastore.org/claude-code-settings.json',
    permissions: { allow: ['Bash(python .claude/hooks/check_listing.py *)', 'Bash(git status)', 'Bash(git diff *)'], ask: ['Bash(python scripts/publish.py *)'], deny: ['Read(./.env)', 'Read(./.env.*)', 'Bash(curl *)'] },
    hooks: {
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'python "${CLAUDE_PROJECT_DIR}/.claude/hooks/protect_secrets.py"' }] }],
      PostToolUse: [{ matcher: 'Edit|Write', hooks: [{ type: 'command', command: 'python "${CLAUDE_PROJECT_DIR}/.claude/hooks/check_listing.py"' }] }],
    },
  }, null, 2),
  mcp: JSON.stringify({ mcpServers: { 'shop-admin': { type: 'http', url: 'https://shop.example/mcp', headers: { Authorization: 'Bearer ${SHOP_API_TOKEN}' } } } }, null, 2),
  skills: 'new-listing\nimage-check', hook: true,
};
const BAD_LISTING = { sku: 'LND-002', title: 'BEST CANDLE HOLDER EVER!!! GLASS RIBBED SMOKED GREY DECOR GIFT IDEA FOR HOME', brand: 'Linden & Co', price_eur: 0, bullets: ['Glass'], images: ['competitor-photo.jpg'] };
const GOOD_LISTING = { sku: 'LND-001', title: 'Linden & Co Stoneware Mug 350 ml, Speckled Sand', brand: 'Linden & Co', price_eur: 14.9, description: 'A sturdy everyday mug…', bullets: ['350 ml', 'Stoneware', 'Dishwasher safe', 'Microwave safe', 'Made in Portugal'], images: ['lnd-001-front.jpg'] };
const LICENSED = ['lnd-001-front.jpg', 'lnd-001-side.jpg'];

const SECRET = /(shpat_[0-9A-Za-z]{16,}|sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[bp]-[A-Za-z0-9-]{10,})/;

function load(s) {
  $('#f-md').value = s.md; $('#f-settings').value = s.settings; $('#f-mcp').value = s.mcp; $('#f-skills').value = s.skills; $('#f-hookfile').checked = s.hook;
}

function audit() {
  const F = [], add = (sev, area, text, fix) => F.push({ sev, area, text, fix });
  const md = $('#f-md').value, lines = md.split('\n').filter(l => l.trim());
  if (!md.trim()) add('medium', 'CLAUDE.md', 'No CLAUDE.md, so every session starts without project context.', 'Add a short file: what the repo is, key commands, shop-specific rules.');
  if (SECRET.test(md)) add('high', 'CLAUDE.md', 'Contains what looks like an API token. Every session (and anyone with the repo) can read it.', 'Remove it, rotate the token, load it from an environment variable.');
  if (lines.length > 200) add('medium', 'CLAUDE.md', `${lines.length} lines. Long files cost context in every session and rules get missed.`, 'Keep it under ~150 lines; move procedures into skills.');
  const counts = {}; lines.forEach(l => { if (l.length > 20) counts[l] = (counts[l] || 0) + 1; });
  const dup = Object.keys(counts).filter(k => counts[k] > 1);
  if (dup.length) add('low', 'CLAUDE.md', `${dup.length} repeated line(s).`, 'Delete duplicates.');
  const shouts = (md.match(/\b(IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS)\b|!!!/g) || []).length;
  if (shouts >= 5) add('low', 'CLAUDE.md', `${shouts} shouted words (IMPORTANT, NEVER, !!!).`, 'State the concrete rule and the reason instead.');
  if (/be careful|never make mistakes|do your best/i.test(md)) add('low', 'CLAUDE.md', 'Vague instructions ("be careful", "never make mistakes").', 'Replace with checkable rules: limits, formats, commands.');

  let s = null;
  try { s = JSON.parse($('#f-settings').value || '{}'); } catch (e) { add('high', 'settings', 'settings.json is not valid JSON, so Claude Code ignores it.', 'Fix the JSON.'); }
  if (s) {
    const allow = s.permissions?.allow || [];
    allow.filter(r => ['Bash', 'Bash(*)', 'Bash(* *)'].includes(r)).forEach(r => add('high', 'permissions', `Allow rule "${r}" lets Claude run any shell command without asking.`, 'Allow specific commands only, e.g. Bash(npm run test *).'));
    if (!(s.permissions?.deny || []).join(' ').includes('.env')) add('medium', 'permissions', 'Nothing stops Claude reading .env files.', 'Deny Read(./.env) and Read(./.env.*).');
    if (!(s.permissions?.ask || []).length) add('low', 'permissions', 'No "ask" rules: publish or deploy commands are not singled out.', 'Put publish/deploy commands under ask.');
    for (const [ev, groups] of Object.entries(s.hooks || {})) for (const g of groups) for (const hk of g.hooks || []) {
      if (!$('#f-hookfile').checked) add('high', 'hooks', `${ev} hook points to a script that does not exist, so it errors on every ${g.matcher || 'tool'} call.`, 'Fix the path.');
      if (!/CLAUDE_PROJECT_DIR/.test(hk.command || '')) add('low', 'hooks', `${ev} hook uses a relative path; it breaks when Claude starts in a subfolder.`, 'Prefix the path with ${CLAUDE_PROJECT_DIR}.');
    }
  }
  const raw = $('#f-mcp').value;
  if (raw.trim()) {
    let m = null;
    try { m = JSON.parse(raw); } catch (e) { add('high', 'MCP', '.mcp.json is not valid JSON.', 'Fix the JSON.'); }
    if (SECRET.test(raw)) add('high', 'MCP', '.mcp.json contains a literal token that gets committed with the repo.', 'Rotate it and use ${ENV_VAR} in headers.');
    if (m) Object.entries(m.mcpServers || {}).forEach(([n, v]) => { if (String(v.url || '').startsWith('http://')) add('medium', 'MCP', `Server "${n}" uses plain http.`, 'Use https.'); });
  }
  if (!$('#f-skills').value.trim()) add('low', 'skills', 'No skills: repeated jobs (new listing, image check) are re-explained each time.', 'Turn each repeated job into .claude/skills/<name>/SKILL.md.');
  return F.sort((a, b) => ['high', 'medium', 'low'].indexOf(a.sev) - ['high', 'medium', 'low'].indexOf(b.sev));
}

function run() {
  const F = audit();
  const pen = F.reduce((t, f) => t + { high: 20, medium: 8, low: 3 }[f.sev], 0);
  const score = Math.max(0, 100 - pen);
  $('#score').textContent = score;
  const g = score >= 90 ? ['ok', 'Healthy'] : score >= 60 ? ['warn', 'Needs work'] : ['bad', 'At risk'];
  $('#grade').className = 'pill ' + g[0]; $('#grade').textContent = g[1];
  const c = s => F.filter(f => f.sev === s).length;
  $('#counts').textContent = `${c('high')} high · ${c('medium')} medium · ${c('low')} low`;
  const box = $('#findings'); box.textContent = '';
  if (!F.length) { box.append(h('div', { class: 'ok-line', style: 'padding:16px 0' }, '✓ No problems found by the automatic checks.')); return; }
  F.forEach(f => box.append(h('div', { class: 'finding' },
    h('div', {}, h('span', { class: 'pill ' + { high: 'bad', medium: 'warn', low: '' }[f.sev] }, f.sev.toUpperCase())),
    h('div', {}, h('b', {}, f.area + ': '), f.text, h('div', { class: 'fix' }, h('b', {}, 'Fix: '), f.fix)))));
}

function checkListing() {
  const out = $('#listing-out'); let d;
  try { d = JSON.parse($('#listing').value); } catch (e) { out.textContent = '✗ Not valid JSON: ' + e.message; return; }
  const p = [];
  ['sku', 'title', 'brand', 'price_eur', 'description', 'bullets', 'images'].forEach(k => { if (!(k in d)) p.push(`missing field "${k}"`); });
  if ((d.title || '').length > 70) p.push(`title is ${d.title.length} characters (max 70)`);
  if (d.title && d.title === d.title.toUpperCase()) p.push('title is ALL CAPS');
  if (d.title && d.brand && !d.title.startsWith(d.brand)) p.push('title must start with the brand');
  if (!(typeof d.price_eur === 'number' && d.price_eur > 0)) p.push('price must be a positive number');
  if (Array.isArray(d.bullets) && d.bullets.length !== 5) p.push(`${d.bullets.length} bullet(s), need 5`);
  (d.images || []).forEach(i => { if (!LICENSED.includes(i)) p.push(`image ${i} has no licence row (authorised images only)`); });
  out.textContent = p.length ? `✗ Blocked, sent back to Claude to fix: ${p.join('; ')}.` : '✓ Listing passes every rule.';
  out.style.color = p.length ? 'var(--bad)' : 'var(--ok)';
}

tabs($('#files'));
load(MESSY);
$('#listing').value = JSON.stringify(BAD_LISTING, null, 2);
$('#run').addEventListener('click', run);
$('#load-messy').addEventListener('click', () => { load(MESSY); run(); });
$('#load-clean').addEventListener('click', () => { load(CLEAN); run(); toast('Loaded the fixed setup'); });
$('#check').addEventListener('click', checkListing);
$('#good').addEventListener('click', () => { $('#listing').value = JSON.stringify(GOOD_LISTING, null, 2); checkListing(); });
