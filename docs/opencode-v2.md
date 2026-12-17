# OpenCode V2 compatibility

ocskillz supports OpenCode V2 from 2.5 onward. It uses the [server plugin API](https://opencode.ai/docs/build/plugins/server) from `@opencode/plugin` 2.6. The package needs no separate desktop or terminal plugin.

## Installation

Add the package to `plugins` in global or project `opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["ocskillz@latest"]
}
```

`opencode plugin add ocskillz@latest` adds the same entry to your global config. `@latest` is checked at startup and every 24 hours; an exact version such as `ocskillz@0.1.0` stays pinned, and `ocskillz@git+https://github.com/mimi1vx/ocskillz` runs the unreleased `main` branch.

The plugin registers `code-reviewer`, `planner`, and `refactor` itself. `AgentEditor.update(id, fn)` creates a missing agent from `Agent.Info.default(id)` before running `fn`, so no `agents` entry is needed. For an agent that already exists, the plugin fills the description, system prompt, mode, and permissions that still equal that default and preserves every field that differs.

To override a bundled agent, declare it in config; the fields you set win:

```jsonc
{
  "agents": {
    "planner": { "description": "My planner" }
  }
}
```

An explicit value equal to the default is indistinguishable from an omitted value and can therefore be filled. This is a V2 plugin API limitation.

## Skill behavior

- Skills load from `skills/*/SKILL.md`. `metadata.opencode/autoinvoke: false` or `disable-model-invocation: true` in a bundled `SKILL.md` hides it from the model's skill list, as for skills OpenCode loads itself. An explicit `metadata.opencode/autoinvoke` boolean wins over `disable-model-invocation`.
- OpenCode 2.6 enables MCP server skills by default. The plugin compares full skill IDs, so `team:git-commit` and `git-commit` can coexist. An existing `git-commit` takes precedence over the bundled copy.

## Command arguments

Commands insert the invocation text literally at each `$ARGUMENTS` placeholder, including dollar sequences such as `$$` and `$&`. If the template has no placeholder, the command appends nonempty arguments after a blank line. Attachments and the requested delivery mode pass through to the session.

## Agent behavior

- `code-reviewer` and `planner` are selectable primary agents.
- `refactor` is subagent-only. Ask a primary agent to launch `refactor` through the `subagent` tool.
- If a bundled agent's permission list contains an invalid rule, the plugin logs the file path and skips that agent. Other agents, skills, and commands still load.
- Plugin-registered commands cannot declare V2's file-based `subagent` behavior. They execute a callback and may switch only to a primary-capable agent, so no bundled command targets `refactor`.
- The planner treats project files as read-only. It reads and writes plan Markdown only under `~/.opencode/plan/`, and changes beads state (`.beads/`) only through `br`, which it may run without prompting. It uses `br` only when the project already has `.beads/`; `br init` is denied.

## Migrating configuration

Use native V2 plural fields and ordered permission rules:

| V1 | V2 |
| --- | --- |
| `plugin` | `plugins` |
| `agent` | `agents` |
| `command` | `commands` |
| `permission` | `permissions` |
| permission action `bash` | `shell` |
| permission action `task` | `subagent` |
| permission actions `write` or `patch` | `edit` |
| agent `prompt` | agent `system` or a Markdown agent body |
| agent `disable` | `disabled` |
| agent `maxSteps` | `steps` |

V2 still accepts many V1 file definitions, but the ocskillz plugin implementation itself is V2-only. Preserve unrelated settings when converting configuration.

## Verification

Install dependencies and run:

```sh
npm test
npm run typecheck
./scripts/validate-skills.sh
```

The validator checks native frontmatter, explicit agent modes, command-to-agent compatibility, and the bundled commands. It then packs the npm tarball, unpacks it with the repo's `node_modules` linked in, starts an isolated `opencode serve` on the unpacked plugin, and verifies that the plugin is active and the skills, agents, and commands are registered. A missing registration (including a file left out of the tarball) or a plugin that fails to load is a failure; the live phase is skipped only when `opencode`, `python3`, or `node_modules` is missing.

For direct inspection, start OpenCode in a project whose configuration loads the plugin and run:

```sh
opencode debug agents
```

Confirm that `code-reviewer` and `planner` report `primary`, while `refactor` reports `subagent`.
