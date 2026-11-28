// Writes docs/audit/TEST-LOG.md from result files.
// Usage: node log.mjs <baseline-label> <latest-label> [history line...]
import fs from 'node:fs';
const [, , baseLabel, lastLabel] = process.argv;
const dir = new URL('./results/', import.meta.url).pathname;
const load = l => l && fs.existsSync(dir + l + '.json') ? JSON.parse(fs.readFileSync(dir + l + '.json')).results : [];
const base = load(baseLabel), last = load(lastLabel);
const sym = { pass: 'P', fail: 'F', 'not-found': 'N', skipped: 'S' };
const cfgs = [[1440, 'paper'], [1440, 'midnight'], [820, 'paper'], [820, 'midnight'], [1280, 'paper'], [800, 'midnight']];
const cell = (rs, id) => { const r = rs.filter(x => x.id === id); if (!r.length) return '·'; return cfgs.map(([w, p]) => { const x = r.find(y => y.w === w && y.pal === p); return x ? sym[x.status] : '·'; }).join(''); };
const verdict = (rs, id) => { const r = rs.filter(x => x.id === id); if (!r.length) return 'untested'; if (r.every(x => x.status === 'pass')) return 'passed'; if (r.some(x => x.status === 'fail')) return 'failed'; if (r.some(x => x.status === 'not-found')) return 'not found'; return 'skipped'; };
const ids = [...new Map([...base, ...last].map(r => [r.id, r])).values()];
const areas = [...new Set(ids.map(r => r.area))];
let md = `# Test log\n\nEvery checklist item is run by \`tests/browser/\` in a real Chromium at 1440px and 820px, in Paper (light) and Midnight (dark). Status letters per configuration, in order 1440 light, 1440 dark, 820 light, 820 dark, then the Yoga 7 touch screen at 1280×800 landscape (light) and 800×1280 portrait (dark): **P** passed, **F** failed, **N** not found, **S** skipped, **·** not run in that configuration (checks marked "once" run at 1440 light, or set their own sizes).\n\n- Baseline: \`${baseLabel}\` (5.6.1, commit 4f7e0b1, served locally; the live site cannot be reached from the test machine). The baseline ran with the first version of each check; checks that were wrong were fixed afterwards (listed in ISSUES.md under Test fixes), so some baseline failures were the check's fault, not the app's.\n- Latest: \`${lastLabel || 'none yet'}\`\n\n`;
for (const a of areas) {
  md += `## ${a}\n| ID | Item | Baseline | Latest | Result | What the check did / found |\n|---|---|---|---|---|---|\n`;
  for (const r of ids.filter(x => x.area === a)) {
    const latest = last.length ? last : base; const pick = latest.filter(x => x.id === r.id);
    const note = (pick.find(x => x.status !== 'pass') || pick[0] || {}).note || '';
    md += `| ${r.id} | ${r.kind === 'B' ? '[B] ' : ''}${r.name} | ${cell(base, r.id)} | ${last.length ? cell(last, r.id) : '·'} | ${verdict(latest, r.id)} | ${note.replace(/\|/g, '/').replace(/\s*\n\s*/g, ' · ').slice(0, 220)} |\n`;
  }
  md += '\n';
}
const hist = new URL('../../docs/audit/TEST-HISTORY.md', import.meta.url).pathname;
md += `## Run history\nSee [TEST-HISTORY.md](TEST-HISTORY.md).\n`;
fs.writeFileSync(new URL('../../docs/audit/TEST-LOG.md', import.meta.url).pathname, md);
const tally = rs => { const t = rs.reduce((t, r) => (t[r.status] = (t[r.status] || 0) + 1, t), {}); return Object.entries(t).map(([k, v]) => `${k} ${v}`).join(', '); };
const line = `- ${new Date().toISOString().slice(0, 16).replace('T', ' ')} \`${lastLabel || baseLabel}\`: ${tally(last.length ? last : base)}\n`;
fs.appendFileSync(hist, fs.existsSync(hist) ? line : '# Test run history\n\n' + line);
console.log('written');
