# Mod template

A minimal Fabric mod for Minecraft 26.3 with game tests, lint, releases and docs already wired up.

## Make a new mod

From the `minecraft_mods` folder:

```sh
npm run new -- "My Mod"
cd my-mod
git init -b main
npm run lint && npm test
```

`npm run new` (`scripts/init.mjs`) takes the name (letters, digits, spaces), copies this template to a new folder next to it, fills in every placeholder and renames the files. It never overwrites an existing folder. For "My Mod" you get:

| Placeholder | Value |
|---|---|
| `__MOD_NAME__` | My Mod |
| `__MOD_ID__` | my_mod |
| `__PKG__` (package `dev.mymod`) | mymod |
| `__CLASS__` | MyMod |
| `__REPO__` (`atjay-mc/my-mod`) | my-mod |

Afterwards: write the description in `src/main/resources/fabric.mod.json` and the README, create the GitHub repo, and add the mod to the root `package.json` if you want shortcuts there.

## Keeping the template current

When a script, workflow or Gradle setting improves in one mod, copy it here too. Versions are in `gradle.properties` (check <https://fabricmc.net/develop>), `src/main/resources/fabric.mod.json` and the README.

Settings screens, Mod Menu and `config/*.json` handling are left out on purpose: add them when a mod needs settings (tidy-golem has a small example).
