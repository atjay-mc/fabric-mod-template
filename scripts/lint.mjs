#!/usr/bin/env node
// Static checks that don't need Minecraft: run with `npm run lint` (CI runs it too, followed by a strict Java compile).
//  - every JSON file under src parses
//  - fabric.mod.json: id/version/authors present, icon file exists, entrypoint classes exist
//  - every mixin listed in a *.mixins.json exists as a Java file in its package
//  - every literal translation key used in Java (Component.translatable("key")) exists in the en_us.json
//  - gradle.properties has a MAJOR.MINOR.PATCH+MC version, and CHANGELOG.md has an entry for it
//  - the scripts themselves parse
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const errors = [];
const fail = (msg) => errors.push(msg);

const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
};

const files = walk('src');
const javaFiles = files.filter((f) => f.endsWith('.java'));
const javaClassExists = (fqcn) => javaFiles.some((f) => f.endsWith(`/${fqcn.replaceAll('.', '/')}.java`));

// 1) JSON parses
const json = {};
for (const f of files.filter((f) => f.endsWith('.json') || f.endsWith('.mcmeta'))) {
  try { json[f] = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { fail(`${f}: invalid JSON (${e.message})`); }
}

// 2) fabric.mod.json files (main mod, dev and test helper mods)
for (const [f, j] of Object.entries(json).filter(([f]) => f.endsWith('/fabric.mod.json'))) {
  for (const key of ['id', 'version', 'name']) if (!j[key]) fail(`${f}: missing "${key}"`);
  const isMain = f.startsWith('src/main/');
  if (isMain && (!Array.isArray(j.authors) || j.authors.length === 0)) fail(`${f}: missing "authors"`);
  if (isMain && !j.license) fail(`${f}: missing "license"`);
  if (j.icon && !files.includes(join(f.replace('/fabric.mod.json', ''), j.icon))) fail(`${f}: icon "${j.icon}" not found`);
  for (const list of Object.values(j.entrypoints || {})) {
    for (const ep of list) {
      const cls = typeof ep === 'string' ? ep : ep.value;
      if (!javaClassExists(cls.split('::')[0])) fail(`${f}: entrypoint class ${cls} not found`);
    }
  }
}

// 3) mixin configs
for (const [f, j] of Object.entries(json).filter(([f]) => f.endsWith('.mixins.json'))) {
  for (const key of ['mixins', 'client', 'server']) {
    for (const m of j[key] || []) if (!javaClassExists(`${j.package}.${m}`)) fail(`${f}: mixin ${j.package}.${m} not found`);
  }
}

// 4) translation keys
const lang = Object.entries(json).find(([f]) => /assets\/[^/]+\/lang\/en_us\.json$/.test(f));
if (lang) {
  const keys = new Set(Object.keys(lang[1]));
  for (const f of javaFiles.filter((f) => !f.includes('/gametest/'))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/translatable\("([^"]+)"\s*[,)]/g)) {
      if (!keys.has(m[1])) fail(`${f}: translation key "${m[1]}" is missing from ${lang[0]}`);
    }
  }
}

// 5) version and changelog
const props = readFileSync('gradle.properties', 'utf8');
const ver = props.match(/^version=(\d+\.\d+\.\d+)\+[\w.]+$/m);
const changelogVersion = process.env.RELEASE_VERSION || (ver && ver[1]); // the release workflow passes the pushed tag's version
if (!ver) fail('gradle.properties: version must look like 1.2.3+26.3');
else if (existsSync('CHANGELOG.md') && !new RegExp(`^## ${changelogVersion.replaceAll('.', '\\.')} `, 'm').test(readFileSync('CHANGELOG.md', 'utf8'))) {
  fail(`CHANGELOG.md: no "## ${changelogVersion} (date)" entry`);
}
if (/org\.gradle\.java\.home=/.test(props)) fail('gradle.properties: remove org.gradle.java.home (keep personal paths in ~/.gradle/gradle.properties)');

// 6) scripts parse
for (const f of readdirSync('scripts').filter((n) => n.endsWith('.mjs'))) {
  try { execFileSync(process.execPath, ['--check', join('scripts', f)], { stdio: 'pipe' }); } catch (e) { fail(`scripts/${f}: syntax error\n${e.stderr}`); }
}

if (errors.length) {
  console.error(`Lint failed (${errors.length}):\n${errors.map((e) => ` - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(`Lint ok: ${Object.keys(json).length} JSON files, ${javaFiles.length} Java files checked.`);
