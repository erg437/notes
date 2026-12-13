// Merges per-configuration results into results/<label>.json and prints failures.
import fs from 'node:fs';
const label = process.argv[2]; const dir = new URL('./results/', import.meta.url).pathname;
if (!label || !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(label)) throw new Error('Invalid results label');
const parts = Array.from({ length: 6 }, (_, i) => label + '-c' + i + '.json');
const missing = parts.filter(f => !fs.existsSync(dir + f));
if (missing.length) throw new Error('Missing configuration results: ' + missing.join(', '));
const results = parts.flatMap(f => JSON.parse(fs.readFileSync(dir + f)).results);
fs.writeFileSync(dir + label + '.json', JSON.stringify({ label, date: new Date().toISOString(), results }, null, 1));
for (const f of parts) fs.unlinkSync(dir + f);
const tally = results.reduce((t, r) => (t[r.status] = (t[r.status] || 0) + 1, t), {});
console.log(label, JSON.stringify(tally));
if (tally.fail || tally['not-found'] || !results.length) process.exitCode = 1;
for (const r of results.filter(r => r.status !== 'pass')) console.log(`${r.status.padEnd(9)} ${r.id.padEnd(5)} ${r.w}/${r.pal.padEnd(8)} ${r.name} :: ${r.note}`);
