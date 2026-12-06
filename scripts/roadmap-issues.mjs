#!/usr/bin/env node
// Turns docs/roadmap.md into GitHub milestones (one per phase) and issues (one per PR).
//   node scripts/roadmap-issues.mjs --check   validate deps and print waves
//   node scripts/roadmap-issues.mjs           dry run against GitHub
//   node scripts/roadmap-issues.mjs --apply   create or update; safe to rerun
// Issues are matched by the hidden marker <!-- roadmap:Pxx -->, never by title.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ROADMAP = new URL('../docs/roadmap.md', import.meta.url);
const LABEL = 'roadmap';
const mode = process.argv.includes('--apply') ? 'apply' : process.argv.includes('--check') ? 'check' : 'dry';

function parse(md) {
  const phases = [];
  const items = [];
  let phase = null;
  let item = null;
  for (const line of md.split('\n')) {
    const ph = line.match(/^## (Fase \d+ — .+)$/);
    const it = line.match(/^### (P\d{2}) · (.+)$/);
    if (ph) {
      phase = ph[1];
      phases.push(phase);
      item = null;
    } else if (it) {
      if (!phase) throw new Error(`${it[1]} appears before any phase`);
      item = { id: it[1], title: it[2], phase, lines: [] };
      items.push(item);
    } else if (line.startsWith('## ')) {
      item = null;
    } else if (item) {
      item.lines.push(line);
    }
  }
  for (const it of items) {
    const dep = it.lines.find((l) => l.startsWith('- Depende de:'));
    if (!dep) throw new Error(`${it.id} has no "Depende de" line`);
    const raw = dep.slice('- Depende de:'.length).trim();
    const before = items.slice(0, items.indexOf(it)).map((i) => i.id);
    it.deps = raw === 'base' ? [] : raw.startsWith('todas') ? before : raw.split(',').map((s) => s.trim());
    for (const d of it.deps) {
      if (!before.includes(d)) throw new Error(`${it.id} depends on ${d}, which is not an earlier item`);
    }
    it.body = it.lines.join('\n').trim();
  }
  return { phases, items };
}

function waves(items) {
  const wave = new Map();
  for (const it of items) wave.set(it.id, 1 + Math.max(0, ...it.deps.map((d) => wave.get(d))));
  const out = [];
  for (const it of items) (out[wave.get(it.id) - 1] ??= []).push(it.id);
  return out;
}

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' });
const ghJson = (...args) => JSON.parse(gh(...args));

const marker = (id) => `<!-- roadmap:${id} -->`;

function renderBody(it, numbers) {
  const deps = it.deps.length ? it.deps.map((d) => `#${numbers.get(d)} (${d})`).join(', ') : 'base';
  const body = it.body.replace(/^- Depende de:.*$/m, `- Depende de: ${deps}`);
  return [
    marker(it.id),
    `**${it.phase}** · \`${it.id}\` en [docs/roadmap.md](../blob/main/docs/roadmap.md)`,
    '',
    body,
    '',
    'Un PR por issue. Cierra la issue con `Closes #<n>` en el PR.',
  ].join('\n');
}

const { phases, items } = parse(readFileSync(ROADMAP, 'utf8'));
console.log(`${phases.length} fases, ${items.length} PRs`);
waves(items).forEach((w, i) => console.log(`oleada ${i + 1}: ${w.join(' ')}`));
if (mode === 'check') process.exit(0);

const act = (desc, fn) => {
  console.log(`${mode === 'apply' ? '' : '[dry] '}${desc}`);
  return mode === 'apply' ? fn() : undefined;
};

const labels = ghJson('label', 'list', '--json', 'name', '--limit', '200').map((l) => l.name);
if (!labels.includes(LABEL)) act(`label ${LABEL}`, () => gh('label', 'create', LABEL, '--color', 'FF4D2E'));

const milestones = ghJson('api', 'repos/{owner}/{repo}/milestones?state=all&per_page=100');
for (const p of phases) {
  if (!milestones.some((m) => m.title === p)) {
    act(`milestone "${p}"`, () => gh('api', 'repos/{owner}/{repo}/milestones', '-f', `title=${p}`));
  }
}

// REST, not `gh issue list`: the latter can miss an issue created seconds ago, which made a rerun duplicate it.
const existing = JSON.parse(gh('api', '--paginate', '--slurp', `repos/{owner}/{repo}/issues?state=all&labels=${LABEL}&per_page=100`))
  .flat()
  .filter((is) => !is.pull_request)
  .map((is) => ({ number: is.number, title: is.title, body: is.body ?? '' }));
const numbers = new Map();
for (const is of existing) {
  const m = is.body.match(/<!-- roadmap:(P\d{2}) -->/);
  if (m) numbers.set(m[1], is.number);
}

for (const it of items) {
  const found = existing.find((is) => numbers.get(it.id) === is.number);
  const body = renderBody(it, numbers);
  if (!found) {
    const url = act(`crear ${it.id} ${it.title}`, () =>
      gh('issue', 'create', '--title', it.title, '--body', body, '--label', LABEL, '--milestone', it.phase).trim(),
    );
    numbers.set(it.id, url ? Number(url.split('/').pop()) : `?${it.id}`);
  } else if (found.body.trim() !== body.trim() || found.title !== it.title) {
    act(`actualizar #${found.number} ${it.id}`, () =>
      gh('issue', 'edit', String(found.number), '--title', it.title, '--body', body, '--milestone', it.phase),
    );
  }
}
