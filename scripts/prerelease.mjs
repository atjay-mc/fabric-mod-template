#!/usr/bin/env node
// Pre-release planner (alpha / beta). Used by .github/workflows/prerelease.yml; locally, `node scripts/prerelease.mjs alpha` prints the plan.
//
// A pre-release is built from any non-main branch (for example one that targets a Minecraft snapshot). It never touches gradle.properties,
// CHANGELOG.md or the stable tags: only the jar's version is overridden (-Pversion=...).
//   tag:      v<base>-<channel>.<n>                      e.g. v2.2.0-alpha.1 (plain, like the stable tags; <n> counts over every branch)
//   version:  <base>-<channel>.<n>+<minecraft_version>   e.g. 2.2.0-alpha.1+26.4-snapshot-9
// <base> is the stable version this pre-release leads up to: BASE if given, otherwise the next minor of the version in gradle.properties.
// <n> counts up from the existing tags of the same base and channel, on any branch (older tags may end in +<mc>), so a tag is never reused.
//
//   CHANNEL=alpha|beta  BASE=2.2.0  node scripts/prerelease.mjs      (or pass the channel as the first argument)
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const channel = (process.env.CHANNEL || process.argv[2] || '').trim();
if (!['alpha', 'beta'].includes(channel)) throw new Error('Channel must be "alpha" or "beta" (CHANNEL env var or first argument).');

const props = readFileSync('gradle.properties', 'utf8');
const ver = props.match(/^version=(\d+)\.(\d+)\.(\d+)(\+.+)?$/m);
const mc = props.match(/^minecraft_version=(\S+)$/m);
if (!ver || !mc) throw new Error('gradle.properties needs a version=MAJOR.MINOR.PATCH+MC line and a minecraft_version line.');

const base = (process.env.BASE || '').trim() || `${ver[1]}.${Number(ver[2]) + 1}.0`;
if (!/^\d+\.\d+\.\d+$/.test(base)) throw new Error(`BASE must look like 2.2.0, got "${base}".`);

const prefix = `v${base}-${channel}.`;
const used = git('tag', '--list', `${prefix}*`).split('\n').map((t) => parseInt(t.slice(prefix.length), 10)).filter(Number.isInteger);
const n = Math.max(0, ...used) + 1;

const plan = { tag: `${prefix}${n}`, version: `${base}-${channel}.${n}`, full: `${base}-${channel}.${n}+${mc[1]}`, channel, minecraft: mc[1] };
console.log(JSON.stringify(plan));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(plan).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
