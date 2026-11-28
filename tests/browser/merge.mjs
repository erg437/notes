// Merges per-configuration results into results/<label>.json and prints failures.
import fs from 'node:fs';
const label = process.argv[2]; const dir = new URL('./results/', import.meta.url).pathname;
const parts = fs.readdirSync(dir).filter(f => f.startsWith(label + '-c') && f.endsWith('.json'));
const results = parts.flatMap(f => JSON.parse(fs.readFileSync(dir + f)).results);
fs.writeFileSync(dir + label + '.json', JSON.stringify({ label, date: new Date().toISOString(), results }, null, 1));
for (const f of parts) fs.unlinkSync(dir + f);
const tally = results.reduce((t, r) => (t[r.status] = (t[r.status] || 0) + 1, t), {});
console.log(label, JSON.stringify(tally));
for (const r of results.filter(r => r.status !== 'pass')) console.log(`${r.status.padEnd(9)} ${r.id.padEnd(5)} ${r.w}/${r.pal.padEnd(8)} ${r.name} :: ${r.note}`);
