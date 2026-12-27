# __MOD_NAME__: development

Notes for people who build, test or change the mod. Players want the [README](../README.md).

## Requirements
- Java 25. Set `JAVA_HOME` to a JDK 25, or put `org.gradle.java.home=/path/to/jdk-25` in your own `~/.gradle/gradle.properties`.
- Node 22+ (only for the npm scripts; no npm packages are installed).

## Scripts (`npm run ...`)
| Script | What it does |
|---|---|
| `build` | compiles, runs the game tests, writes `build/libs/*.jar` |
| `test` | headless game tests in `src/gametest` |
| `lint` | JSON and metadata checks, then a strict Java compile (`lint:fast`: only the checks) |
| `client` | dev client. With `../dev_util` present it starts at GUI scale 5 in an always-noon world |
| `client:fresh` | the same, with no worlds: `run/saves` is moved to `run/saves-backup/<time>` |
| `client:new-world` | the same, after copying a dev world for the current Minecraft version (`-- <world>` picks one) |
| `server` | dev server |
| `release:dry` | shows the version CI would release next |

Manual checks are in [CLIENT_CHECKLIST.md](CLIENT_CHECKLIST.md).

## Releases
- **One branch per Minecraft version.** `mc-26.3`, `mc-26.4`, `mc-27.1` and so on are the release lines: each has its own `minecraft_version`, version number, tags and `CHANGELOG.md`. `main` only follows the newest version (fast-forward it to the newest `mc-*` branch) and never releases or builds. Keep `main` up to date anyway: GitHub only lets `workflow_dispatch` start a workflow (`modrinth.yml`) whose file is on the default branch. To fix an older version, commit to its branch; to carry the fix to a newer one, cherry-pick or merge it there yourself. Name a branch for a Minecraft snapshot something else (for example `snap-27.1`) so it never publishes a stable release.
- `release.yml` runs on every push to an `mc-*` branch: `feat!:` is a major release, `feat:` minor, `fix:` / `perf:` / `revert:` patch; other types alone release nothing. The first release waits for the first of those.
- A release bumps `gradle.properties`, writes `CHANGELOG.md`, commits and pushes to that same branch, tags it with the plain version (`v1.1.0`; the jar keeps `+26.3` in its name, and a version number any branch already used is skipped, so tags never collide) and publishes the jar (not marked "Latest": several branches release in parallel). Never edit those by hand.
- `modrinth.yml` uploads a GitHub release to Modrinth (Fabric, Fabric API required, Mod Menu optional; edit the `dependencies` list for your mod). It reads the Minecraft version from the jar's name. `release.yml` starts it after every stable release. To upload an existing release by hand, run **Modrinth** from the Actions tab and give the tag. It needs the repo variable `MODRINTH_ID` (the Modrinth project ID) and the secret `MODRINTH_TOKEN` (an organization secret works), and is skipped while `MODRINTH_ID` is empty. Alpha and beta builds and `npm run deploy` stay on GitHub only.
- `ci.yml` runs lint, tests and build on pull requests and on branches other than `main` and `mc-*`; `prerelease.yml` builds an alpha or beta from a non-main branch by hand (tag `v2.2.0-alpha.1+26.4`).
- Without GitHub Actions, run `npm run deploy` on an `mc-*` branch (or `npm run deploy -- alpha` / `beta` on any branch except `main`) with the GitHub CLI signed in. It does the same steps, **pushes** and publishes the release. Add `--dry` to check without committing, tagging, pushing or publishing.

Without GitHub Actions, release from your machine with the GitHub CLI signed in: `npm run deploy` on `main`, or `npm run deploy -- alpha` (or `beta`) on any other branch. It does the same steps, **pushes** and publishes the release. `BUMP` and `BASE` work as environment variables. Add `--dry` (`npm run deploy -- --dry`) to run the checks and tests without committing, tagging, pushing or publishing.

## How it works
Describe each mixin and the rule it implements here.
