export const rankingPath = '/data/api/rankings.json';

const formNames = {
  tatsugiri: '米立龙（上弓姿势）',
  tatsugiridroopy: '米立龙（下垂姿势）',
  tatsugiristretchy: '米立龙（平挺姿势）',
  greninjabond: '甲贺忍蛙（特性“牵绊变身”）',
};

export function localizedForm(id) {
  return Object.hasOwn(formNames, id) ? formNames[id] : undefined;
}

export function buildPureRankings(data, resolveName) {
  const snapshot = data?.rankings?.Current;
  if (!Number.isFinite(Date.parse(data?.generatedAt))) throw new Error('上游纯榜缺少有效时间戳');
  const lists = {};
  for (const format of ['Singles', 'Doubles']) {
    const rows = snapshot?.[format];
    if (!Array.isArray(rows) || rows.length < 100 || data.counts?.Current?.[format] !== rows.length) {
      throw new Error(`上游 ${format} 纯榜不完整`);
    }
    let prior = 0;
    const seen = new Set();
    lists[format.toLowerCase()] = rows.map(({ showdownId: id, name: nameEn, position }) => {
      if (!/^[a-z0-9]+$/.test(id || '') || !nameEn || seen.has(id) || !Number.isInteger(position) || position < Math.max(1, prior)) {
        throw new Error(`上游 ${format} 纯榜行无效：${id}`);
      }
      seen.add(id);
      prior = position;
      return { id, position, nameEn, nameZh: localizedForm(id) ?? resolveName({ id, nameEn }) ?? nameEn };
    });
    if (rows[0].position !== 1) throw new Error(`上游 ${format} 纯榜缺少第 1 名`);
  }

  const active = data.seasons?.find((season) => /^M\d+$/.test(season));
  const season = active && ['Singles', 'Doubles'].every((format) => {
    const named = data.rankings?.[active]?.[format];
    return named?.length === snapshot[format].length && named.every((row, i) =>
      row.showdownId === snapshot[format][i].showdownId && row.position === snapshot[format][i].position);
  }) ? active : null;
  return {
    season: season ? season.replace(/^M/, 'M-') : null,
    regulation: season === 'M9' ? 'M-D' : null,
    generatedAt: data.generatedAt,
    ...lists,
  };
}
