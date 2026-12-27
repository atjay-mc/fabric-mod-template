#!/usr/bin/env node
// Manual release from your machine, for when GitHub Actions is not available. Same steps as the workflows.
//
//   npm run deploy                    on an mc-<version> branch: what release.yml does (BUMP=patch|minor|major forces the bump)
//   npm run deploy -- alpha|beta      on any branch except main: what prerelease.yml does (BASE=2.2.0 optional)
//   add --dry to either                run the checks and tests; no commit, tag, push or publish (works uncommitted)
//
// Needs the GitHub CLI, signed in (`gh auth login`). If publishing a stable release fails, fix the cause and run it again.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const run = (cmd, args, env) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
const read = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const plan = (script, ...args) => {
	const text = read(process.execPath, `scripts/${script}`, ...args);
	console.log(text);
	return JSON.parse(text.split('\n').pop()); // the planners print their result last
};
const gradle = (...args) => run('./gradlew', args);
const publish = (tag, ...args) => {
	const jars = readdirSync('build/libs').filter((n) => n.endsWith('.jar')).map((n) => `build/libs/${n}`);
	const repo = read('gh', 'repo', 'view', '--json', 'name', '-q', '.name');
	run('gh', ['release', 'create', tag, ...jars, '--verify-tag', '--title', `${repo} ${tag}`, ...args]);
};

const dry = process.argv.includes('--dry');
const channel = process.argv.slice(2).find((a) => a !== '--dry');
const branch = read('git', 'branch', '--show-current');
const releaseBranch = branch.startsWith('mc-');
if (branch === 'main' || (!channel && !releaseBranch)) throw new Error('Run `npm run deploy` on an mc-<version> branch, or `npm run deploy -- alpha|beta` on any branch except main.');
if (!dry && read('git', 'status', '--porcelain')) throw new Error('Commit or stash your changes first.');
run('gh', ['auth', 'status']);
run('git', ['fetch', '--tags', 'origin']);

if (channel) {
	const { tag, full, minecraft } = plan('prerelease.mjs', channel);
	gradle('clean', 'build', `-Pversion=${full}`);
	if (!dry) {
		run('git', ['tag', '-a', tag, '-m', tag]);
		run('git', ['push', 'origin', tag]);
		publish(tag, '--prerelease', '--notes', `${channel} build for Minecraft ${minecraft}. Not a stable release: expect bugs, and it only runs on that Minecraft version.`);
	}
} else {
	run('git', ['merge-base', '--is-ancestor', `origin/${branch}`, 'HEAD']); // stops here if the branch is behind: pull first
	run(process.execPath, ['scripts/lint.mjs']);
	gradle('clean', 'compileJava', 'compileClientJava', 'compileGametestJava', '-PlintStrict');
	gradle('build'); // compiles and runs the game tests before anything is committed or tagged
	const { release, tag, version } = plan('release.mjs', dry ? '--dry' : '--ci');
	if (release && !dry) {
		run(process.execPath, ['scripts/lint.mjs'], { RELEASE_VERSION: version });
		gradle('clean', 'assemble'); // rebuild the jar with the new version number
		run('git', ['push', '--atomic', 'origin', `HEAD:${branch}`, tag]);
		const notes = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m).find((s) => s.startsWith(`${version} `));
		publish(tag, '--latest=false', '--notes', notes ? notes.slice(notes.indexOf('\n')).trim() : `Release ${tag}`);
	}
}
