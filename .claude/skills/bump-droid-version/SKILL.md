---
name: bump-droid-version
description: Use when updating tweakdroid for a new Factory Droid release and verifying the patched binary.
---

# Bump tweakdroid to a new Droid version

A Droid update replaces the binary and removes all patches. Resolve failures before advancing to the next step.

Run commands from the tweakdroid repo. If `tweakdroid` is not linked globally,
use `node src/index.mjs` instead. Add `--binary /path/to/droid` when `droid` on
PATH is not the binary you mean.

## Ground rules

- Send a prompt to a model only when the user requests a live smoke test.
- Search the binary with `grep -a` or with node. Plain BSD `grep` gives false
  negatives on it. Prefer the bundle from step 3.
- Do not make backup copies of the binary. To experiment, copy it to a temp
  directory, use `--binary` or `--output`, and delete the copy afterwards.

## 1. Update Droid

```bash
droid update
droid --version
```

Extraction removes obsolete files from `~/.tweakdroid/system-prompts/`. Note distinctive text from old prompts before extracting if you need it to locate replacements.

## 2. Extract and read every warning

```bash
tweakdroid --extract
tweakdroid --apply --dry-run
```

Warnings and what they mean:

- `known prompt(s) were not found in this build and were skipped` - a
  fingerprint drifted or the prompt was removed. Go to step 3.
- `fingerprint ... is not unique` or `no string literal encloses fingerprint` -
  the fingerprint now matches twice, or sits too far into its literal. Go to
  step 3. One bad fingerprint aborts the whole extract.
- `edited prompt(s) match no prompt in this Droid build` - an override in
  `~/.tweakdroid/edited-prompts` has no extracted target. Resolve fingerprint drift first.
  If Droid removed the prompt, delete the override or move it to the replacement.
- `the factory text behind N edited prompt(s) changed` - Droid rewrote a prompt
  you override. Diff `system-prompts/<file>` against your edit and carry over
  the upstream changes you want.
- `neither router-byok-map.json nor native BYOK covers these Auto Model labels` -
  an uncovered label can route to Factory’s billed endpoint. See step 5.
- `feature-flags.json names flags this Droid build does not have` - a flag was
  renamed or removed. Go to step 6.
- For a skipped provider router, check whether prompt 01 or 02 is missing. For a missing
  custom-model resolver, feature-flag resolver, snapshot merger or `cannot unhide` warning,
  inspect the anchors in step 7. Without the snapshot merger only resolver calls see forced flags.
- `system-prompts were extracted from Droid X, but the binary is Droid Y` - run
  `--extract` again.

## 3. Find a new fingerprint for a drifted prompt

Prompts live in the `PROMPTS` table in `src/index.mjs`. A `fingerprint` identifies one factory literal.

Dump the factory bundle (restored in memory) and search for old text from before extraction or from Git history.

```bash
tweakdroid --dump-source /tmp/droid.js
node -e 'const s=require("fs").readFileSync("/tmp/droid.js","utf8");const q=process.argv[1];let i=-1,n=0;while((i=s.indexOf(q,i+1))!==-1){n++;console.log(i,JSON.stringify(s.slice(i-200,i+200)))}console.log("hits:",n)' 'a distinctive phrase'
```

Pick authored prose near the opening quote, with no intervening quote, identifier or `${...}` expression. It must match both the source and decoded literal. Only template literals can contain real newlines. If variants share the prose, use a unique phrase or a `contentMatch` that selects exactly one decoded prompt.

Update `PROMPTS` and rerun `--extract` to check round trips and overlaps. For a removed prompt, delete its entry, matching file in `prompts/edited-prompts/` and README mentions.

## 4. Inspect the bundle

`/tmp/droid.js` from step 3 is the factory bundle: every JavaScript module of
the binary in table order, each after a `/*twd-chunk /$bunfs/root/<name>*/`
line. Minified names are unique only within one module, so follow an
identifier inside its module (or through that module's `import{...}from`), and
look up functions with `functionBody(source, name, at)`, which searches only the
module containing position `at`. Useful anchors (string literals, which
survive minification):

- Flag catalog entries look like `Name:{displayName:"...",statsigName:"...",defaultValue:!1}`.
- The core flag resolver takes `(statsigName, opts)` and reads env overrides
  with `if (v !== void 0 && !opts?.ignoreEnvOverrides) return v;`.
- The env-override merger calls the env-override reader and copies its result
  into the snapshot object it is given
  (`let a=T();if(!a)return;for(let[o,l]of Object.entries(a))t[o]=l`). If the reader returns `null`,
  `FACTORY_FEATURE_FLAGS_OVERRIDES` has no effect in that build.
- The system-message builder is exported as `buildSystemMessageBlocks:<name>`.
- Router candidates sit next to `Router candidate reasoningEffort is not in the registry supported set`.
- Hidden subcommands are registered with `addCommand(<factory>(),{hidden:!0})`,
  and each factory starts with `new <Command>("<name>")`.
- `droid exec --help` text starts with `Usage: droid exec [options] [prompt]`.

## 5. Re-derive router labels

```bash
tweakdroid --list-router-labels
```

It prints `candidates`, `classifiers` (in the order Droid tries them), and
`fastCandidates` (the `-fast` variants Auto Model Fast uses). If any field is
`null` or empty, check the anchors in `routerLabels()` in `src/index.mjs` against the bundle.

Then cover every label with your own custom model, in one of two ways:

- Remap: edit `~/.tweakdroid/router-byok-map.json` or use the TUI Model Router
  view. Keep keys for labels older versions emit; they are harmless.
- Native BYOK: `tweakdroid --native-byok` shows the status, and
  `tweakdroid --native-byok-assign LABEL=custom:ID` assigns a label.

List your custom model ids with `droid exec -m __probe__ --list-tools`. The
model id is invalid on purpose: Droid prints the available models and exits
without calling a model. Update `DEFAULT_ROUTER_LABELS` in `src/tui/helpers.mjs`
to match the release.

## 6. Re-derive flags, hidden commands, and settings

```bash
tweakdroid --list-flags     # every flag: default, cached server value, forced value
tweakdroid --list-hidden    # hidden commands tweakdroid can show, and whether each is patchable
tweakdroid --list-settings  # settings.json toggles
```

- For a renamed flag, update `~/.tweakdroid/feature-flags.json` with
  `tweakdroid --flag NEW=on --flag OLD=default`, and update `FLAG_NOTES` in
  `src/catalog.mjs`.
- For each flag in `FLAG_NOTES`, re-check in the bundle what it gates. Find its
  catalog key (`Key:{displayName:...,statsigName:"name"...}`), then every
  `.Key` reference, and read the code around each one. Note any settings key it
  also needs (add it to `SETTINGS` in `src/catalog.mjs`) and whether it still
  does anything.
- For hidden commands, compare the top-level `addCommand(...,{hidden:!0})`
  calls with `HIDDEN_COMMANDS` in `src/catalog.mjs`.
- For settings, check the settings schema (search for a key such as
  `anthropicConversationCacheMode:` or `enableDroidShield:`) for renamed keys or
  enum values.
- Mark unread flags as ineffective. Check for server-side Statsig configs such as
  `script_tool_models` and `execute_risk_classifier_shadow`. Local flags cannot force them.

## 7. Repair a code patch

When a code patch reports "not found" or "ambiguous", find the new shape in the
bundle and update the regex in `src/index.mjs`:

- feature flags: `FLAG_RESOLVER_*` and `FLAG_SNAPSHOT_*`
- remap: `applyRouterByokRemap`
- provider router: `systemMessageBuilder` and `analyzeRouterTargets`
- unhide: `hiddenCommandSite` and `EXEC_HELP_ANCHOR`

Anchor on string literals and structure. Capture identifiers because they vary by build and platform. Require exactly one match per patch. `codeMatches` only filters out protected ranges. Each patch must have a patched form that
`restoreSource` recognizes and turns back into the exact factory text.
`--apply` refuses to write a bundle that does not parse or that does not
restore to the factory bundle.

## 8. Apply and verify

Update the supported version and label lists in `README.md` and the facts in `src/catalog.mjs`.

Run `pnpm check` and `pnpm test:compat` (or `pnpm test:compat --binary /path/to/droid`) first.
The compatibility test uses an isolated copy and settings. It checks prompt edits, code patches,
TUI fallback labels, hidden commands, idempotence and byte-identical factory source restoration.
Its invalid-model probe expects `auto, auto-fast,` with `alloy_fast` on and its absence with the
flag off. If a patched module behaves like stock, check that `patchedBunData` cleared its Bun
bytecode pointer and source hash.

Walk through every TUI view and test Apply on a temporary copy. Droid Settings and Native Auto
BYOK write `~/.factory/settings.json` directly even with `--binary`. Isolate both settings and
tweakdroid configuration for the walkthrough.

```bash
scratch=$(mktemp -d)
mkdir -p "$scratch/.factory"
if [ -f ~/.factory/settings.json ]; then cp ~/.factory/settings.json "$scratch/.factory/settings.json"; fi
cp -R ~/.tweakdroid "$scratch/config"
cp "$(which droid)" "$scratch/droid"
FACTORY_HOME_OVERRIDE="$scratch" tweakdroid --dir "$scratch/config" --binary "$scratch/droid"
```

Remove the temporary directory after testing.

Then apply to the real binary and check both inverse dry-runs:

```bash
tweakdroid --apply
tweakdroid --apply --dry-run      # Dry run: no changes.
tweakdroid --restore --dry-run    # Dry run: source would change.
droid --version                   # the new version
codesign -v "$(which droid)" # macOS only; silent on success
```

Restart running Droid sessions: they keep the old code in memory.

## 9. Optional live smoke tests (only when the user asks)

These send real requests:

- `droid exec -m custom:<id> "Reply with OK"` checks a BYOK model end to end.
- `droid exec -m auto "Reply with OK"` checks Auto Model. Then read the routing
  decision in `~/.factory/logs/droid-log-single.log`:

  ```bash
  grep -a '\[Model-Router\] Routed' ~/.factory/logs/droid-log-single.log | tail -3
  ```

  `modelId` is the chosen label and `source` is the classifier label. For a
  native BYOK classifier, `source` is `<label>:byok`. `source: "fallback"`
  means the classifier failed and Droid used its fallback model, which usually
  points at an auth or proxy problem upstream, not at tweakdroid.

## BYOK through a Claude-subscription proxy

If your Anthropic custom models go through a local proxy that uses a Claude
subscription, the proxy must forward Droid's system prompt. Otherwise Claude
never sees your prompt edits, although GPT requests still do. In CLIProxyAPI
that setting is `cloak-forward-system-prompt: true`. To check what reaches the
model, turn on the proxy's request log and look at the system field of one
request; do not ask the model to describe its own prompt.

## Recovery

- `tweakdroid --restore` puts back the factory bundle using only what the
  patched binary carries (each replaced prompt stores its factory text in a
  `/*twd:<id>:<base64>*/` marker, and code patches have recognizable forms).
- If restore refuses (binaries patched by a much older tweakdroid), run
  `droid update` or reinstall Droid.
- Settings tweakdroid wrote to `~/.factory/settings.json` are not part of the
  binary. Undo them with `tweakdroid --setting KEY=unset` and
  `tweakdroid --native-byok-unassign LABEL` (which needs no binary).

## Finish

- Once `pnpm check` and `pnpm test:compat`
  pass and `--apply` succeeded on the real binary, commit everything on `main`
  as `Support Droid X.Y.Z` (one commit per version, with a short body listing
  what drifted), then run `git pull --rebase` and `git push` without asking. Do not push if any
  check failed; report the failure instead.
