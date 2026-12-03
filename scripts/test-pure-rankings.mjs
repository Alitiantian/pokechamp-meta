import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildPureRankings } from './pure-rankings.mjs';

const current = JSON.parse(fs.readFileSync(new URL('../data/current.json', import.meta.url)));
const code = fs.readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ data: current });
vm.runInContext(code.replace(/\binit\(\);\s*$/, '') + '\nstate.data = data;', ctx);
const run = (code) => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
const check = (data, format, weight, mode) => {
  ctx.data = data;
  vm.runInContext(`Object.assign(state, {data, singleWeight: ${weight}, mode: "${mode}", query: "", limit: 100})`, ctx);
  const expected = data.pureRankings[format].slice(0, 100).map(p => [p.id, p.position]);
  assert.deepEqual(run('currentRows().map(p => [p.id, p.combinedRank])'), expected);
};

for (const mode of ['linear', 'top', 'dual']) {
  check(current, 'singles', 100, mode);
  check(current, 'doubles', 0, mode);
}
const maybeFiles = process.argv.slice(2);
for (const f of maybeFiles) {
  const raw = JSON.parse(fs.readFileSync(f));
  const pureRankings = buildPureRankings(raw, ({ nameEn }) => nameEn);
  for (const [format, weight] of [['singles', 100], ['doubles', 0]]) {
    const title = format[0].toUpperCase() + format.slice(1);
    assert.deepEqual(pureRankings[format].map(p => [p.id, p.position]),
      raw.rankings.Current[title].map(p => [p.showdownId, p.position]));
    check({ ...current, pureRankings }, format, weight, 'linear');
  }
  const bad = structuredClone(raw);
  bad.rankings.Current.Singles[1].showdownId = bad.rankings.Current.Singles[0].showdownId;
  assert.throws(() => buildPureRankings(bad, () => ''), /纯榜行无效/);
}
ctx.data = current;
vm.runInContext('Object.assign(state, {data, singleWeight: 100, query: "米立龙", limit: 100})', ctx);
assert.deepEqual(new Set(run('currentRows().map(p => p.id)')),
  new Set(current.pureRankings.singles.filter(p => p.nameZh.includes('米立龙')).map(p => p.id)));
if (process.env.BASELINE) {
  const baseline = JSON.parse(fs.readFileSync(process.env.BASELINE));
  const rows = (data) => {
    ctx.data = data;
    vm.runInContext('Object.assign(state, {data, singleWeight: 20, mode: "linear", query: "", limit: 100})', ctx);
    return run('currentRows().map(p => [p.id, p.combinedRank, p.score])');
  };
  assert.deepEqual(rows(current), rows(baseline));
}
console.log('OK: 纯榜来源顺序与名次、三种算法端点、中文搜索及综合榜回归');
