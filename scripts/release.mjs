#!/usr/bin/env node
// Release planner. CI runs it on every push to an mc-<version> branch (`--ci`); locally, `npm run release:dry` shows what CI would do.
//
// The next version is decided from the commit messages since the last tag (Conventional Commits):
//   feat! / "BREAKING CHANGE" -> major,  feat -> minor,  fix / perf / revert -> patch.
//   Only those types make a release; docs, chore, ci, test, style, refactor and build alone do not.
// Special cases:
//   - no tag yet: the version already in gradle.properties is the first release (tagged as is, no bump), but only once
//     a feat/fix/perf/revert or breaking commit exists (a scaffold-only history releases nothing)
//   - HEAD already carries the latest tag: that tagged version is (re)published
// The "+26.4" Minecraft suffix stays in gradle.properties (it is in the jar's name), but tags are the plain version
// (v1.1.0). A version number is used once for the whole repo: if another mc-<version> branch already released it, the
// patch number goes up until it is free, so two branches can never collide on a tag.
//
//   node scripts/release.mjs --dry            print the plan, change nothing
//   node scripts/release.mjs --ci             apply it: bump gradle.properties, update CHANGELOG.md, commit, tag
//   BUMP=minor node scripts/release.mjs --ci  force patch | minor | major (workflow_dispatch input)
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const dry = process.argv.includes('--dry');
const ci = process.argv.includes('--ci');
const forced = ['patch', 'minor', 'major'].find((b) => b === (process.env.BUMP || '').trim());
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const out = (o) => {
  console.log(JSON.stringify(o));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(o).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
};

const props = readFileSync('gradle.properties', 'utf8');
const match = props.match(/^version=(\d+)\.(\d+)\.(\d+)(\+.+)?$/m);
if (!match) throw new Error('No version=MAJOR.MINOR.PATCH+MC line found in gradle.properties');
const [, maj, min, pat, mc = ''] = match;
const current = `${maj}.${min}.${pat}`;

if (!dry && !ci && git('status', '--porcelain')) {
  console.error('Working tree has uncommitted changes. Commit or stash them first (or use --dry).');
  process.exit(1);
}

let lastTag = '';
// The newest tag reachable from this branch (older tags may carry a +<mc> suffix).
try { lastTag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', '--exclude', 'v*-alpha.*', '--exclude', 'v*-beta.*'); } catch { /* no tag yet */ }
const head = git('rev-parse', 'HEAD');

// 1) first release: publish the version that is already in gradle.properties
if (!lastTag) {
  // The very first release waits for the first feat/fix/perf/revert (or breaking) commit, so the
  // scaffold commit (chore:) pushed to main does not publish an empty 0.1.0.
  let history = '';
  try { history = git('log', '--format=%s%n%b'); } catch { /* no commits yet */ }
  const releasing = /^(feat|fix|perf|revert)(\([^)]*\))?!?:/m.test(history) || /^\w+(\([^)]*\))?!:/m.test(history) || /BREAKING CHANGE/.test(history);
  if (!releasing && !forced) {
    console.log('No tag yet and no feat/fix/perf/revert commit: nothing to release.');
    out({ release: false });
    process.exit(0);
  }
  const tag = `v${current}`;
  console.log(`No tag yet: first release is ${tag} (version from gradle.properties).`);
  if (!dry) git('tag', '-a', tag, '-m', tag);
  out({ release: true, tag, version: current, full: `${current}${mc}`, committed: false });
  process.exit(0);
}

// 2) HEAD is the tagged commit: nothing new, make sure that tag has a release
if (git('rev-list', '-n', '1', lastTag) === head) {
  console.log(`HEAD is ${lastTag}: (re)publishing that version.`);
  const v = lastTag.slice(1).split('+')[0]; // v1.1.0+26.3 -> 1.1.0
  out({ release: true, tag: lastTag, version: v, full: `${v}${mc}`, committed: false, existing: true });
  process.exit(0);
}

// 3) decide the bump from the commits since the last tag
const log = git('log', `${lastTag}..HEAD`, '--format=%s%x1f%b%x1e').split('\x1e').map((s) => s.trim()).filter(Boolean)
  .map((entry) => { const [subject, body = ''] = entry.split('\x1f'); return { subject: subject.trim(), body }; })
  .filter((c) => !c.subject.startsWith('chore(release)'));
const typeOf = (c) => (c.subject.match(/^(\w+)(\([^)]*\))?(!)?:/) || [])[1] || 'other';
const breaking = (c) => /^\w+(\([^)]*\))?!:/.test(c.subject) || /BREAKING CHANGE/.test(c.body);
const releasing = new Set(['feat', 'fix', 'perf', 'revert']);
const relevant = log.filter((c) => releasing.has(typeOf(c)) || breaking(c));

let bump = forced;
if (!bump) {
  if (relevant.length === 0) {
    console.log(`No release: ${log.length} commit(s) since ${lastTag}, none of them feat/fix/perf/revert or breaking.`);
    out({ release: false });
    process.exit(0);
  }
  bump = relevant.some(breaking) ? 'major' : relevant.some((c) => typeOf(c) === 'feat') ? 'minor' : 'patch';
}

let [M, m, p] = [Number(maj), Number(min), Number(pat)];
if (bump === 'major') { M++; m = 0; p = 0; } else if (bump === 'minor') { m++; p = 0; } else { p++; }
// every version any branch has released (tags are fetched in full), so the number is never reused
const used = new Set(git('tag', '--list', 'v[0-9]*').split('\n').map((t) => t.slice(1).split('+')[0]));
while (used.has(`${M}.${m}.${p}`)) p++;
const next = `${M}.${m}.${p}`;
const tag = `v${next}`;

const groups = { feat: 'Added', fix: 'Fixed', perf: 'Performance', revert: 'Reverted' };
const sections = {};
for (const c of (relevant.length ? relevant : log)) {
  const title = groups[typeOf(c)] || 'Other changes';
  (sections[title] ||= []).push(c.subject.replace(/^\w+(\([^)]*\))?!?:\s*/, '') + (breaking(c) ? ' (BREAKING)' : ''));
}
const date = new Date().toISOString().slice(0, 10);
let entry = `## ${next} (${date})\n`;
for (const title of ['Added', 'Fixed', 'Performance', 'Reverted', 'Other changes']) {
  if (sections[title]) entry += `\n### ${title}\n${sections[title].map((l) => `- ${l}`).join('\n')}\n`;
}

console.log(`${current} -> ${next} (${bump}${forced ? ', forced' : ''}; ${relevant.length} releasing commit(s) since ${lastTag})\n`);
console.log(entry);
if (dry) { out({ release: true, tag, version: next, full: `${next}${mc}`, committed: true, dry: true }); process.exit(0); }

writeFileSync('gradle.properties', props.replace(match[0], `version=${next}${mc}`));
const old = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8').replace(/^# Changelog\s*/, '') : '';
writeFileSync('CHANGELOG.md', `# Changelog\n\n${entry}\n${old}`.trimEnd() + '\n');
if (existsSync('README.md')) { // keep the jar name in the README current
  const readme = readFileSync('README.md', 'utf8');
  writeFileSync('README.md', readme.replace(/-\d+\.\d+\.\d+(\+[\w.]+)\.jar/g, `-${next}$1.jar`));
}
git('add', '-A');
git('commit', '-m', `chore(release): ${tag}${ci ? ' [skip ci]' : ''}`);
git('tag', '-a', tag, '-m', tag);
out({ release: true, tag, version: next, full: `${next}${mc}`, committed: true });
