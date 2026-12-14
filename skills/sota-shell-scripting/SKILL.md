---
name: sota-shell-scripting
description: >-
  Write, modify or audit shell scripts and ad hoc commands (Bash, sh, zsh, PowerShell,
  .ps1, CI, init, entrypoints, wrappers, Makefiles). Use before trusting shell
  conclusions, especially empty grep/rg searches, pipelines or exit status. Covers
  quoting, splitting, globbing, pipefail, ShellCheck, shfmt and Windows
  ErrorActionPreference.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Shell Scripting

Read repository instructions first. This skill owns writing and auditing bash and
PowerShell scripts, and verifying conclusions drawn from ad-hoc shell command output.
`sota-code-security` owns application-level injection policy; `sota-sandboxing` owns
subprocess and isolation boundaries.

Target Bash 5.x (macOS ships Bash 3.2 and defaults to zsh; check portability). Use POSIX
sh only where required, e.g. BusyBox, dash or init.

## First decision: should this be shell at all?

**Do NOT use shell when any of these hold.** Recommend Python/Go (or the project's primary
language) instead, and say so explicitly in BUILD and AUDIT output:

- Script exceeds ~100 lines of actual logic (not counting boilerplate/usage text).
- Needs real data structures (nested maps, JSON manipulation beyond a `jq` one-liner, sets).
- Needs granular error handling (retry *this* step, distinguish error kinds, partial rollback).
- Does arithmetic beyond integers, date math, or float comparison.
- Parses structured formats (JSON/YAML/XML) with string surgery instead of `jq`/`yq`.
- Needs portable concurrency beyond "run N jobs and `wait`".
- Is security-critical input handling (auth, parsing untrusted network data).

Shell is the right tool for: gluing processes together, CI steps, container entrypoints,
small install/deploy wrappers, environment setup — anything that is mostly *invoking other
programs* rather than computing.

## BUILD mode

When writing or modifying shell scripts:

1. **Pick the dialect deliberately.** `#!/usr/bin/env bash` unless the target is a minimal
   container/init context that only guarantees POSIX `sh`. Never `#!/bin/sh` with bashisms.
2. **Start every bash script from the safety preamble** ([rules/01](rules/01-safety-baseline.md)): `set -euo pipefail`,
   trap-based cleanup, `IFS` discipline — and know where `set -e` does NOT fire.
3. **Quote every expansion.** `"$var"`, `"$@"`, `"$(cmd)"`. Build commands with arrays,
   never with string concatenation.
4. **Errors are loud and routed to stderr** with script name + context; exit codes are
   meaningful and documented in `--help`.
5. **Make it idempotent and interrupt-safe**: `mktemp` + `trap` cleanup, atomic writes via
   `mv`, check-before-create, `flock` if concurrent runs are possible.
6. **Run `shellcheck` (treat all findings as blockers, suppress only with a justifying
   comment) and `shfmt -d` before declaring done.** If they are unavailable locally, ask the
   operator to install them; only if they decline, state that and flag CI
   must run them.
7. Provide `--help` always; `--version` for distributed tools; `set -x` behind a
   `DEBUG`/`TRACE` env guard, never unconditionally (secret leakage).

## AUDIT mode

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

When reviewing existing shell scripts, hunt the defect classes in rules/ files bottom-up
(each rules file ends with an audit checklist of grep patterns and ShellCheck codes).
Run `shellcheck -S style` on every script if available; correlate findings with context —
ShellCheck flags symptoms, you judge exploitability and blast radius.

Severity conventions:

| Severity | Meaning | Examples |
|---|---|---|
| CRITICAL | Exploitable or data-destroying now | `eval` on untrusted input; unquoted var in `rm -rf`; secrets in argv/`set -x`; curl\|bash of unpinned URL in prod |
| HIGH | Will corrupt/fail on realistic input or failure | unquoted expansions in destructive paths; missing `set -e`/error checks around critical steps; predictable temp files; non-atomic config writes; missing `exec` in entrypoint (signals lost) |
| MEDIUM | Latent bug or fragility | parsing `ls`; `which` instead of `command -v`; missing `pipefail`; no `--` separators; no timeouts on network calls; `echo` for variable data |
| LOW | Style/maintainability with safety implications | missing `local`; `[ ]` where `[[ ]]` intended; missing `readonly`; inconsistent error messages |

Finding format:

```
[SEVERITY] file:line — short title (SCxxxx if applicable)
  Evidence: the offending line(s), verbatim
  Impact: what input/condition triggers it and what breaks
  Fix: concrete replacement code
  Effort: trivial | small | medium | large
```

## Rules index

| File | Covers |
|---|---|
| [rules/01](rules/01-safety-baseline.md) | Shebang, set -euo pipefail limits, quoting, splitting and zsh differences (06 §1). Background launch success isn’t completion. Read back failed pushes/writes before retrying; never force first. |
| [rules/07](rules/07-powershell.md) | PowerShell: native failures need $PSNativeCommandUseErrorActionPreference, not just ErrorActionPreference. Check all three statuses, function scope, pwsh -Command last statement and Actions custom shell propagation. Invoke-Expression, execution policy limits, PSScriptAnalyzer. |
| [rules/06](rules/06-ad-hoc-commands.md) | Ad hoc checks, one-liners, container copies and absence claims: control the sweep in the same invocation. Check zsh joining, pipestatus, NOMATCH, revision:path modifiers and piped heredocs; symlinks, ignores, wrappers, rg -r replacement, leading dashes, BSD regex escapes, suppressed errors, fallback messages and hardcoded labels. |
| [rules/09](rules/09-listing-and-selection.md) | Enumeration and selection: reconcile limits, pagination, server totals and conflicting counts. Verify population (newest/default, size/blocks, port owner, volume, glob, stale refs), named-file filters, process self-matches including ancestors, $! subshells and watches before CI registers. Clean status can mean zero checks. |
| [rules/08](rules/08-ad-hoc-side-effects.md) | Side effects of probes: bound disk, memory (macOS lacks memory rlimit), process count including cleanup, stdin waits and crash artifacts. Hand off tested commands verbatim without interactive zsh comment lines. |
| [rules/05](rules/05-constructs-and-cleanup.md) | Constructs: argv arrays, IFS, traps (ERR needs -E in functions), mktemp, tests, printf, local/readonly, globs (never parse ls), piped loops, increments and octal dates. Check jq regex escapes and silent optional filters, in-place edits breaking links, BASH_SOURCE relocation, live rewrites and nested heredocs. |
| [rules/02](rules/02-robustness-correctness.md) | Arguments, help/version, validation, POSIX portability, stderr/status, PIPESTATUS, command discovery, network deadlines/retries, flock/jobs, atomic idempotent writes and filenames. Handle expected empty command substitutions explicitly under set -e (counts, extraction, jq -e). |
| [rules/03](rules/03-security.md) | Eval/injection, argv/env/xtrace secrets, PATH and recursive wrapper/alias shadowing, sudo, curl-to-shell, temp races, umask, ShellCheck including style severity and shfmt gates. |
| [rules/04](rules/04-ci-and-operational.md) | Actions interpolation/YAML, entrypoints (exec, PID 1, privilege drop), Makefiles, logging, background builds (killing launcher can orphan compiler), push/publish gated with &&. |

## Top 10 non-negotiables

1. `#!/usr/bin/env bash` + `set -euo pipefail` on every bash script — and explicit error
   handling where `-e` is known not to fire (conditions, `&&`/`||`, command substitution
   in assignments-with-modifiers, process substitution).
2. Quote **every** expansion: `"$var"`, `"$@"`, `"${arr[@]}"`, `"$(cmd)"`. SC2086 is a
   bug, not style.
3. Build argument lists with arrays; pass them as `"${args[@]}"`. Never accumulate a
   command in a string and `eval`/word-split it.
4. `trap cleanup EXIT` with an idempotent cleanup function; temp paths only via `mktemp`.
5. Never `eval`, `bash -c`, or `sh -c` with interpolated untrusted data; use `--` before
   positional file/user arguments to every command that supports it.
6. No secrets in argv, in environment dumps, or under `set -x` — **including `sh -x script`
   run to debug it**, which traces even `[ -n "$KEY" ]`; `set +x` around sensitive
   sections; read secrets from files or fds.
7. Errors to stderr with context (`script: failed to X: $detail`); meaningful exit codes;
   never `exit 0` on failure paths.
8. Network calls get `--fail`, `--max-time`/timeouts, and bounded retries — never bare
   `curl url | ...`.
9. Handle arbitrary filenames: `find -print0 | xargs -0` / `-exec ... +`, `while IFS= read -r`,
   never iterate `$(ls)` or unquoted globs from variables.
10. ShellCheck (clean, or annotated suppressions) + shfmt enforced in CI; a shell script
    without CI linting is unreviewed code.

## Cross-references

- CI pipeline hardening, `${{ }}` injection, action pinning → CI and supply-chain controls
- Secret storage/rotation → secrets-management guidance
- Container image/runtime hardening → [`sota-sandboxing`](../sota-sandboxing/SKILL.md), plus cloud-infrastructure guidance
- When the "don't use shell" rule fires → [`sota-python`](../sota-python/SKILL.md) / [`sota-golang`](../sota-golang/SKILL.md)
