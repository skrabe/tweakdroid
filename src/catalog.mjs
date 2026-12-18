// What tweakdroid knows about Droid's toggles, shared by the CLI and the TUI.
// Facts here were read from the Droid 1.37.0 bundle; re-check them when you
// bump Droid (see .claude/skills/bump-droid-version).

// Subcommands Droid registers with {hidden:!0} (they work when typed; hiding
// only keeps them out of `droid --help`), plus the Script-tool option that
// `droid exec --help` leaves out.
export const HIDDEN_COMMANDS = [
  {
    name: 'statusline-probe',
    kind: 'command',
    description: 'Runs your configured statusLine command once under Droid\'s 5 s budget and prints the result as JSON (local; the /statusline agent uses it).',
  },
  {
    name: 'rules',
    kind: 'command',
    description: '`droid rules check [--file] [--command] [--json]` validates your Execute-command permission rules, runs their self-tests, and with --command previews the policy decision for one command (local).',
  },
  {
    name: 'document',
    kind: 'command',
    description: '`droid document export <spec> [output] [--browser <path>]` renders a document spec (*.xlsx.json, *.pdf.json, *.docx.json, or *.pptx.html) to Excel, PDF, Word, or PowerPoint (local; PowerPoint slides use an installed Chromium browser).',
  },
  {
    name: 'wiki-read',
    kind: 'command',
    description: 'Prints the Factory wiki page tree or one page for a repository.',
    needs: 'a Factory login and wiki access for the repository',
  },
  {
    name: 'wiki-search',
    kind: 'command',
    description: 'Searches a repository\'s Factory wiki.',
    needs: 'a Factory login and wiki access for the repository',
  },
  {
    name: 'wiki-upload',
    kind: 'command',
    description: 'Uploads a markdown wiki directory to Factory and/or GitHub (`--check` only reports whether wiki cloud sync is enabled for your organization and, with --repo-url, whether that repository would accept an upload).',
    needs: 'a Factory login and wiki access for the repository',
  },
  {
    name: 'pull-request',
    kind: 'command',
    description: '`droid pull-request manifest-begin|manifest-validate|manifest-submit|manifest-release`: leases a pull request, checks a layer manifest (the PR diff split into review layers, JSON on stdin) against the local git diff, and submits or releases it (used by Factory\'s PR reviewer sessions).',
    needs: 'Factory backend access for everything except manifest-validate, which is local',
  },
  {
    name: 'record-triage-input',
    kind: 'command',
    description: 'Reports how many messages a triage automation run consumed (POSTs to Factory\'s Software Factory triage-inputs API for its SIGNAL metric).',
    needs: 'a Factory login with Software Factory enabled for your organization',
  },
  {
    name: 'exec-script-options',
    kind: 'exec-help',
    description: 'Lists --tool-execution-mode in `droid exec --help` (it is accepted either way).',
    helpText:
      '  --tool-execution-mode <mode>  direct-only | script-only (overrides the default script_tool_models check)\n',
  },
];

// Notes for the flags worth knowing about, in the order the TUI lists them.
// `needs` names what else must be true for the flag to change anything.
export const FLAG_NOTES = {
  alloy: {
    text: 'Auto Model. Not read by 1.37.0 (catalog default ON): the "auto" model no longer has a feature flag, so toggling this changes nothing.',
    needs: 'using "auto" still needs access to the candidate models: Factory entitlement, or the Model Router remap / native BYOK',
  },
  alloy_byok: {
    text: 'Auto Model Full BYOK. Not read by 1.37.0 (catalog default ON): routing a label to the custom model with useInRouter: true and baseModelId: <label> now depends only on modelPolicy.allowFactoryRouterByok: true, so toggling this changes nothing.',
  },
  alloy_fast: {
    text: 'Adds the "auto-fast" model (Auto Model over the fast model variants).',
    needs: 'access to the -fast candidates: Factory entitlement, or the Model Router remap / native BYOK',
  },
  automations_v2: {
    text: 'Not read by 1.37.0 (catalog default ON): the local /automations command and the automation tools are always available, so toggling this changes nothing.',
  },
  output_style_setting: {
    text: 'Not read by 1.37.0 (catalog default ON): outputStyle and Output style in /settings are always available, so toggling this changes nothing.',
  },
  one_hour_anthropic_caching: {
    text: 'Enables anthropicConversationCacheMode ("1h" for a 1-hour Anthropic cache TTL, or "5m-1h-keepalive" for 5-minute TTL during turns with a background 1-hour cache-promotion request in daemon sessions). While off, Droid stays on "5m".',
    needs: 'anthropicConversationCacheMode set to "1h" or "5m-1h-keepalive" in settings.json',
  },
  cli_rules_engine: {
    text: 'Execute-command allow/ask/block checks use the compiled rules engine (built-in rules, your allow/deny lists, and optional permissionRules) instead of the legacy list matcher. `droid rules check` validates rules either way; its --command preview uses the legacy matcher while this is off.',
  },
  mid_conversation_tool_changes: {
    text: 'When tools load mid-session (ToolSearch/MCP deferred tools), sends them without breaking the prompt cache (Anthropic beta defer_loading; OpenAI tool_search items).',
    needs: 'deferred tools in use and a supported built-in model; Anthropic BYOK customs are excluded, supported OpenAI customs are included unless disabled on the provider (your proxy must accept tool_search items)',
  },
  'droid_shield_2.0': {
    text: 'Droid Shield 2.0: before git commit/push, also asks Factory-hosted risk classifiers (not just the secret scan), and scans background git commands too.',
    needs: 'enableDroidShield: true (off by default in 1.37.0), org droidShield20OptIn not false, and Factory backend access; without it the classifier call fails and the plain secret scan decides',
  },
  wiki: {
    text: 'Not read by 1.37.0 (catalog default ON): the built-in wiki skills and the wiki-read/search/upload commands are always available, so toggling this changes nothing.',
  },
  software_factory: {
    text: 'Not read by 1.37.0 (catalog default OFF): Droid dropped the built-in Software Factory skills and the software-factory command, so toggling this changes nothing.',
  },
};

// Droid settings that are plain keys of ~/.factory/settings.json (flat: the
// file's top level is Droid's "general" settings). droidDefault is Droid's
// built-in value when the key is absent; flag is the Statsig flag without
// which Droid ignores the setting.
export const SETTINGS = [
  {
    key: 'outputStyle',
    path: ['outputStyle'],
    // Any style id: "default", the built-in "concise", or a custom style's id.
    type: 'string',
    values: ['default', 'concise'],
    droidDefault: 'default',
    description:
      'Output style appended to the system prompt in interactive TUI sessions. "default" adds nothing, "concise" is built in (prompt file 70). Custom styles live in ~/.factory/output-styles/*.md; pick one in Droid\'s /settings, or set its id here (--setting outputStyle=<id>). unset removes the key.',
  },
  {
    key: 'anthropicConversationCacheMode',
    path: ['anthropicConversationCacheMode'],
    type: 'enum',
    values: ['5m', '1h', '5m-1h-keepalive'],
    droidDefault: '5m',
    flag: 'one_hour_anthropic_caching',
    flagEffect: 'ignores it (uses "5m")',
    description:
      'Anthropic prompt-cache TTL mode: "5m" (default), "1h" (1-hour TTL), or "5m-1h-keepalive" (5-minute TTL during turns with a background 1-hour promotion request in daemon sessions). Replaces the removed enableOneHourAnthropicCaching setting.',
  },
  {
    key: 'enableDroidShield',
    path: ['enableDroidShield'],
    type: 'boolean',
    droidDefault: false,
    description: 'Droid Shield secret scanning before git commit/push (Droid 2.0 classifiers on top when the droid_shield_2.0 flag is on). Off by default in 1.37.0.',
  },
  {
    key: 'modelPolicy.allowFactoryRouterByok',
    path: ['modelPolicy', 'allowFactoryRouterByok'],
    type: 'boolean',
    droidDefault: false,
    description:
      'Model-policy gate for native Auto Model BYOK: Droid only uses custom models marked useInRouter/baseModelId when this is true. An org policy that sets it wins over this file.',
  },
  {
    key: 'modelPolicy.factoryRouterByokOnly',
    path: ['modelPolicy', 'factoryRouterByokOnly'],
    type: 'boolean',
    droidDefault: false,
    description:
      'Native BYOK only: Auto Model drops every label that has no BYOK model (and skips Factory classifiers), so nothing goes to Factory\'s billed endpoint. With one eligible candidate Droid skips the classifier entirely.',
  },
];
