export type Sample = { week: number; y: number; x: Record<string, number> };
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function correlation(pairs: [number, number][]) {
  if (pairs.length < 12) return undefined;
  const x = mean(pairs.map(([value]) => value));
  const y = mean(pairs.map(([, value]) => value));
  let xx = 0, yy = 0, xy = 0;
  for (const [exposure, response] of pairs) {
    xx += (exposure - x) ** 2;
    yy += (response - y) ** 2;
    xy += (exposure - x) * (response - y);
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : undefined;
}

// Each pair contributes one conditional likelihood term with the weekly intercept canceled out.
export function matchedOdds(samples: Sample[], feature: string) {
  const weeks = new Map<number, Sample[]>();
  for (const sample of samples) weeks.set(sample.week, [...(weeks.get(sample.week) ?? []), sample]);
  const differences: number[] = [];
  for (const week of weeks.values()) {
    const cases = week.filter((row) => row.y === 1 && feature in row.x);
    const controls = week.filter((row) => row.y === 0 && feature in row.x);
    for (let i = 0; i < Math.min(cases.length, controls.length); i++) {
      const delta = cases[i].x[feature] - controls[i].x[feature];
      if (delta) differences.push(delta);
    }
  }
  if (differences.length < 8 || !differences.some((d) => d > 0) || !differences.some((d) => d < 0)) return;
  const unit = Math.sqrt(mean(differences.map((d) => d * d)));
  const standardized = differences.map((d) => d / unit);
  let beta = 0;
  for (let i = 0; i < 20; i++) {
    let gradient = -beta;
    let information = 1;
    for (const delta of standardized) {
      const p = 1 / (1 + Math.exp(-beta * delta));
      gradient += delta * (1 - p);
      information += delta * delta * p * (1 - p);
    }
    beta += gradient / information;
  }
  return { odds: Math.exp(beta), pairs: differences.length, unit };
}

type Tree = { value: number } | { feature: string; threshold: number; left: Tree; right: Tree };
const variance = (rows: Sample[]) => {
  const p = mean(rows.map((row) => row.y));
  return rows.length * p * (1 - p);
};

function grow(rows: Sample[], fields: string[], depth: number, random: () => number): Tree {
  const leaf = { value: mean(rows.map((row) => row.y)) };
  if (depth === 0 || rows.length < 8 || leaf.value === 0 || leaf.value === 1) return leaf;
  let split: { feature: string; threshold: number; left: Sample[]; right: Sample[] } | undefined;
  let best = variance(rows);
  const options = fields.map((feature) => ({ feature, rank: random() })).sort((a, b) => a.rank - b.rank).slice(0, Math.ceil(Math.sqrt(fields.length)));
  for (const { feature } of options) {
    const sorted = [...new Set(rows.map((row) => row.x[feature]))].sort((a, b) => a - b);
    for (const index of new Set([0.2, 0.4, 0.6, 0.8].map((fraction) => Math.min(sorted.length - 2, Math.floor(sorted.length * fraction))))) {
      if (index < 0) continue;
      const threshold = (sorted[index] + sorted[index + 1]) / 2;
      const left = rows.filter((row) => row.x[feature] <= threshold);
      const right = rows.filter((row) => row.x[feature] > threshold);
      if (left.length < 4 || right.length < 4) continue;
      const cost = variance(left) + variance(right);
      if (cost < best) {
        best = cost;
        split = { feature, threshold, left, right };
      }
    }
  }
  if (!split) return leaf;
  return { feature: split.feature, threshold: split.threshold, left: grow(split.left, fields, depth - 1, random), right: grow(split.right, fields, depth - 1, random) };
}

function predict(tree: Tree, values: Sample["x"]): number {
  if ("value" in tree) return tree.value;
  return predict(values[tree.feature] <= tree.threshold ? tree.left : tree.right, values);
}

export function forestShap(samples: Sample[], candidates: string[]) {
  if (samples.length < 50) return;
  const offset = Math.floor(samples.length * 0.8);
  const training = samples.slice(0, offset);
  const latest = samples.at(-1)!;
  const ranked = candidates.flatMap((key) => {
    if (!training.every((row) => key in row.x)) return [];
    const r = correlation(training.map((row) => [row.x[key], row.y]));
    return r === undefined ? [] : [{ key, rank: Math.abs(r) }];
  }).sort((a, b) => b.rank - a.rank);
  const fields = ranked.slice(0, 6).map(({ key }) => key);
  if (!fields.every((key) => key in latest.x)) return;
  const cases = training.filter((row) => row.y === 1).length;
  if (!fields.length || cases < 10 || training.length - cases < 10) return;
  let seed = 82;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const forest = Array.from({ length: 24 }, () => grow(training.map(() => training[Math.floor(random() * training.length)]), fields, 4, random));
  const predictForest = (values: Sample["x"]) => mean(forest.map((tree) => predict(tree, values)));
  const validation = samples.slice(offset).filter((row) => fields.every((key) => key in row.x));
  const brier = mean(validation.map((row) => (predictForest(row.x) - row.y) ** 2));
  const baseline = mean(validation.map((row) => (cases / training.length - row.y) ** 2));
  if (validation.length < 10 || brier >= baseline) return;
  const background = training.filter((_, index) => index % Math.ceil(training.length / 32) === 0);
  const coalition = Array.from({ length: 2 ** fields.length }, (_, mask) => mean(background.map((row) => {
    const values = { ...row.x };
    fields.forEach((key, i) => { if (mask & (1 << i)) values[key] = latest.x[key]; });
    return predictForest(values);
  })));
  const factorial = (n: number): number => n < 2 ? 1 : n * factorial(n - 1);
  const contributions = fields.map((feature, index) => {
    let value = 0;
    const bit = 1 << index;
    coalition.forEach((without, mask) => {
      if (mask & bit) return;
      const size = mask.toString(2).replace(/0/g, "").length;
      value += factorial(size) * factorial(fields.length - size - 1) / factorial(fields.length) * (coalition[mask | bit] - without);
    });
    return { feature, value };
  }).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return { contributions, brier, baseline, at: latest };
}
