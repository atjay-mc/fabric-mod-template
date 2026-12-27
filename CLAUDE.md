# __MOD_NAME__

Fabric mod (`dev.__PKG__`, mod id `__MOD_ID__`). Players read [README.md](README.md); developers read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Where things are

- `src/main/java/dev/__PKG__/`: `__CLASS__` is the entrypoint. Mixins go in `mixin/` and are listed in `src/main/resources/__MOD_ID__.mixins.json`.
- `src/client/java/dev/__PKG__/client/`: client-only code.
- `src/gametest/java/dev/__PKG__/test/`: headless game tests. A new test class also goes into `src/gametest/resources/fabric.mod.json`.
- `scripts/` and `.github/workflows/`: lint, dev client preparation, release and pre-release.

## Rules for changes

- **Tests:** add or update a game test for new logic. Client behaviour goes in `docs/CLIENT_CHECKLIST.md` as an unchecked item; never tick items. Tests are not run by Claude (see workspace rules).
- **Docs:** keep the README and `docs/` in step with every change.

## Style

- Tabs for indentation. Javadoc `/** ... */` on classes and non-obvious methods, explaining why.
- No new compiler lint warnings (`-Xlint:all`, strict in `npm run lint` and CI).

## Releases

- CI plans releases from commit messages (conventional commits): `feat!:` major, `feat:` minor, `fix:`/`perf:`/`revert:` patch. `docs:`, `chore:`, `ci:`, `test:`, `refactor:`, `style:` and `build:` alone make no release.
- Never edit `CHANGELOG.md`, the version number in `gradle.properties`, or tags by hand. `release.yml` does it.
- Releases come from the `mc-<version>` branches (one per Minecraft version), never from `main`, which only follows the newest version. A push to an `mc-*` branch releases that version and uploads it to Modrinth. Details in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
- Commit messages carry no co-author line.

See `../.claude/CLAUDE.md` for the workspace rules (no commands, no self-verifying, ask before commits).
