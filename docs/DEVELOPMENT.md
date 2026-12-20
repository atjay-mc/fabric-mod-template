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
`release.yml` runs on every push to `main` and releases from the commit messages: `feat!:` major, `feat:` minor, `fix:`/`perf:`/`revert:` patch. Nothing is released until the first such commit. `prerelease.yml` is run by hand on any other branch for alpha and beta builds. `ci.yml` checks pull requests and other branches.

Without GitHub Actions, release from your machine with the GitHub CLI signed in: `npm run deploy` on `main`, or `npm run deploy -- alpha` (or `beta`) on any other branch. It does the same steps, **pushes** and publishes the release. `BUMP` and `BASE` work as environment variables. Add `--dry` (`npm run deploy -- --dry`) to run the checks and tests without committing, tagging, pushing or publishing.

## How it works
Describe each mixin and the rule it implements here.
