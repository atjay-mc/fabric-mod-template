#!/usr/bin/env node
// Creates a new mod next to mod_template: npm run new -- "My Mod"
// Copies the template, fills the placeholders in file names and contents, and leaves out this script and TEMPLATE.md.
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const name = (process.argv[2] || '').trim();
if (!/^[A-Za-z][A-Za-z0-9 ]*$/.test(name)) {
  console.error('Usage: npm run new -- "My Mod"   (letters, digits and spaces)');
  process.exit(1);
}

const words = name.split(/ +/);
const lower = words.map((w) => w.toLowerCase());
const values = {
  MOD_NAME: words.join(' '),
  MOD_ID: lower.join('_'),
  REPO: lower.join('-'),
  PKG: lower.join(''),
  CLASS: words.map((w) => w[0].toUpperCase() + w.slice(1)).join(''),
};
const fill = (text) => text.replace(/__(MOD_NAME|MOD_ID|REPO|PKG|CLASS)__/g, (_, key) => values[key]);

const template = fileURLToPath(new URL('..', import.meta.url));
const target = join(template, '..', values.REPO);
if (existsSync(target)) {
  console.error(`${target} already exists: nothing created.`);
  process.exit(1);
}
if (!existsSync(join(template, 'gradlew'))) {
  console.error('The template has no Gradle wrapper yet: copy gradle/, gradlew, the shared scripts and workflows into it first.');
  process.exit(1);
}

const leftOut = new Set(['.git', '.gradle', '.DS_Store', 'build', 'run', 'init.mjs', 'TEMPLATE.md']);
cpSync(template, target, { recursive: true, filter: (src) => !leftOut.has(basename(src)) });

function walk(dir) {
  for (const entry of readdirSync(dir).filter((e) => e !== 'gradle' && e !== 'gradlew')) { // the wrapper is binary or generic
    const path = join(dir, fill(entry));
    if (fill(entry) !== entry) renameSync(join(dir, entry), path);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    const text = readFileSync(path, 'utf8');
    if (fill(text) !== text) writeFileSync(path, fill(text));
  }
}
walk(target);

console.log(`Created ${values.REPO}/ ("${values.MOD_NAME}", id ${values.MOD_ID}, package dev.${values.PKG}).
Next: cd ${values.REPO} && git init -b main && npm run lint && npm test`);
