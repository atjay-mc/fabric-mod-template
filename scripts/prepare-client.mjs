#!/usr/bin/env node
// Prepares the dev client's run folder before `./gradlew runClient`: no accessibility onboarding screen. (GUI scale 5 is set by the shared dev_util mod, ../dev_util.) Other options in run/options.txt are left alone.
//   node scripts/prepare-client.mjs           keep the existing worlds in run/saves
//   node scripts/prepare-client.mjs --fresh   start with no worlds: run/saves is moved to run/saves-backup/<time>, never deleted
//   node scripts/prepare-client.mjs --new-world [world] --run
//       duplicates a dev world into run/saves/tw_<minecraft_version> (for example tw_26.3) and then
//       starts the client. A new Minecraft version upgrades a world for good, so the copy is the one to open. The world to
//       copy is `world` (a folder name in run/saves), or the most recently played one when no name is given. The original is
//       never touched and an existing copy is never overwritten. The copy has the same name in the world list as its folder. With no world to copy, nothing is created: make a new one in the game.
//       `--run` starts ./gradlew runClient from here, so a name given after `npm run client:new-world --` reaches this script.
import { spawnSync } from 'node:child_process';
import { gunzipSync, gzipSync } from 'node:zlib';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';

const dir = 'run';
const args = process.argv.slice(2);

/** An NBT tag header as bytes: the tag type, the name length (2 bytes) and the name. */
const tag = (type, name) => Buffer.concat([Buffer.from([type, 0, name.length]), Buffer.from(name)]);

/** Where the 2 byte length of the first string tag called `name` starts (at or after `from`), or -1. */
function stringAt(nbt, name, from = 0) {
  const at = nbt.indexOf(tag(8, name), from);
  return at < 0 ? -1 : at + 3 + name.length;
}

/**
 * Sets the world's display name (the "LevelName" string in level.dat) so the world list shows the same name as the folder.
 * level.dat is gzipped NBT, and a string is a length plus bytes with nothing else depending on its size, so the one
 * "LevelName" string is patched in place. Returns false (and changes nothing) if it is not found exactly once.
 */
function setLevelName(world, name) {
  const file = `${world}/level.dat`;
  const nbt = gunzipSync(readFileSync(file));
  const lengthAt = stringAt(nbt, 'LevelName');
  if (lengthAt < 0 || nbt.indexOf(tag(8, 'LevelName'), lengthAt) >= 0) return false;
  const oldLength = nbt.readUInt16BE(lengthAt);
  const value = Buffer.from(name, 'utf8');
  const length = Buffer.alloc(2);
  length.writeUInt16BE(value.length);
  writeFileSync(file, gzipSync(Buffer.concat([nbt.subarray(0, lengthAt), length, value, nbt.subarray(lengthAt + 2 + oldLength)])));
  return true;
}

/** The Minecraft version that last saved the world (the "Name" string inside the "Version" compound of level.dat), or undefined if it cannot be read. */
function levelVersion(world) {
  try {
    const nbt = gunzipSync(readFileSync(`${world}/level.dat`));
    const version = nbt.indexOf(tag(10, 'Version'));
    const at = version < 0 ? -1 : stringAt(nbt, 'Name', version);
    return at < 0 ? undefined : nbt.toString('utf8', at + 2, at + 2 + nbt.readUInt16BE(at));
  } catch { return undefined; }
}

/** Duplicates `requested` (or the newest world) as tw_<version>. Returns false if the named world does not exist. */
function newWorld(requested) {
  const version = /^minecraft_version=(.+)$/m.exec(readFileSync('gradle.properties', 'utf8'))?.[1]?.trim();
  if (!version) { console.log('No minecraft_version in gradle.properties: nothing copied.'); return true; }
  const saves = `${dir}/saves`;
  const target = `tw_${version}`;
  const worlds = existsSync(saves) ? readdirSync(saves).filter((name) => existsSync(`${saves}/${name}/level.dat`)) : [];
  // A world for this version exists when the folder is there (a copy not opened yet still says it is from the old version)
  // or when a world's saved version is already this one. Either way no second copy is made.
  const existing = worlds.find((name) => name === target || levelVersion(`${saves}/${name}`) === version);
  if (existing) { console.log(`A world for ${version} already exists ("${existing}"): no new copy made, open that one.`); return true; }

  let source = requested;
  if (source) {
    if (!worlds.includes(source)) {
      console.error(`No world "${source}" in ${saves}. Worlds there: ${worlds.join(', ') || '(none)'}`);
      return false;
    }
  } else {
    source = worlds.sort((a, b) => statSync(`${saves}/${b}/level.dat`).mtimeMs - statSync(`${saves}/${a}/level.dat`).mtimeMs)[0];
    if (!source) { console.log('No dev world to copy: create a new world in the game.'); return true; }
  }
  // Only the display name is changed afterwards: the version saved in level.dat stays the original's, so the game upgrades the copy when it is first opened.
  cpSync(`${saves}/${source}`, `${saves}/${target}`, { recursive: true, filter: (src) => !src.endsWith('session.lock') });
  console.log(`Copied world "${source}" to "${target}" for ${version}. Open the copy; the original stays as it was.`);
  if (setLevelName(`${saves}/${target}`, target)) console.log(`The world is called "${target}" in the game too.`);
  else console.log(`Could not set the in-game name; it keeps the name of "${source}". Rename it in the game if you like.`);
  return true;
}

mkdirSync(dir, { recursive: true });
if (args.includes('--fresh') && existsSync(`${dir}/saves`)) {
  // Moved aside, never deleted: the run folder is shared by all branches and git does not track it, so a deleted world is gone for good.
  const backup = `${dir}/saves-backup/${new Date().toISOString().replace(/[:.]/g, '-')}`;
  mkdirSync(`${dir}/saves-backup`, { recursive: true });
  renameSync(`${dir}/saves`, backup);
  console.log(`Moved run/saves to ${backup}. To get the worlds back, move them into run/saves.`);
}
if (args.includes('--new-world')) {
  const name = args.find((a) => !a.startsWith('--'));
  if (name && /[\\/]|^\.\.?$/.test(name)) { console.error(`"${name}" is not a world folder name.`); process.exit(1); }
  if (!newWorld(name)) process.exit(1);
}

const file = `${dir}/options.txt`;
const wanted = { onboardAccessibility: 'false' };
const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
for (const [key, value] of Object.entries(wanted)) {
  const i = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (i >= 0) lines[i] = `${key}:${value}`; else lines.push(`${key}:${value}`);
}
writeFileSync(file, lines.join('\n') + '\n');
console.log(`Set ${Object.entries(wanted).map(([k, v]) => `${k}=${v}`).join(', ')} in ${file}`);

if (args.includes('--run')) process.exit(spawnSync('./gradlew', ['runClient'], { stdio: 'inherit' }).status ?? 1);
