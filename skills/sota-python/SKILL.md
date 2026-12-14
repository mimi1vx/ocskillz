---
name: sota-python
description: >-
  Write, package, debug or audit Python code and tooling: pyproject.toml,
  requirements, pip, uv, venv, Ruff, ty, type hints, asyncio, Pydantic, FastAPI,
  Django, SQLAlchemy, pytest, performance, security and dependencies.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Python (2026)

## Local integration policy

Inspect `AGENTS.md`, `pyproject.toml`, lockfiles, CI, and supported Python
versions before proposing changes. For new projects and explicit modernization
work, strongly prefer **uv** for environments, dependencies, locking, and
commands; **Ruff** for linting and formatting; and **ty** for type checking.
For established projects, use their effective package manager, formatter,
linter, and type checker unless the user requests migration. A different but
working toolchain is not an audit finding by itself.

This skill owns Python semantics, frameworks, and runner syntax.
`sota-testing` owns language-agnostic test strategy, doubles, test data, and
suite health. `debug-loop` owns debugging sequence, and
`deep-performance-audit` owns baseline/profile/equivalence methodology.

Read this entry fully. Use the index to select rules on demand.

## BUILD mode

1. Check `uv.lock`, `.python-version`, Ruff and type settings; respect the Python floor.
   Scaffold new projects per [rules/01](rules/01-tooling-project-setup.md). Commit the
   lock; CI installs with `--locked`. No unlocked pip installs in CI or images.
2. Gate CI on one strict checker. Annotate public APIs; no `Any` across modules. Parse
   external data with Pydantic v2 (`extra="forbid"`); use frozen, slotted dataclasses
   internally, never raw JSON.
3. Avoid mutable defaults. Use context managers, `pathlib`, explicit UTF-8 and lazy `%`
   logging. Chain errors with `raise ... from e`; no bare `except` or swallowed
   exceptions. Catch `Exception` only at top-level boundaries with `logger.exception`.
4. Use `TaskGroup`-owned tasks only; offload blocking calls to threads/processes, apply
   `asyncio.timeout` to every external await and re-raise `CancelledError`.
5. Always bind SQL parameters, use argv with `shell=False` and `--` before user args,
   and extract archives safely. Never `eval`, `exec`, `pickle.loads` or `yaml.load`
   uncontrolled data. Use `secrets`, `compare_digest` and TLS verification; never
   hardcode credentials.
6. Include independent, parallel- and random-order-safe pytest tests with fixtures and
   parametrization; use Hypothesis for invariants. Choose sets, `join` and generators
   where appropriate. Profile before optimizing or claiming gains; skip cold
   micro-optimizations.
7. Run configured gates before completion. Defaults: `ruff check --fix` and
   `ruff format` before presenting code; require passing `uv run ruff check .`,
   `uv run ruff format --check .`, `uv run ty check` and tests via `uv run`.

## AUDIT mode

1. Run configured lint, type, test and security gates, then every rule checklist.
   Justify each N/A in the report; absence can be a finding. Derive source paths. Use
   supplemental ephemeral tools (Ruff, Bandit, pip-audit) only with permission. Audit
   the project lock via [rules/08 §1](rules/08-supply-chain.md): bare `uvx pip-audit`
   checks its own environment; use the counted form because empty dependencies exit 1.
2. Inspect validation boundaries, exceptions, task ownership, N+1 queries, cache
   invalidation and test independence.
3. Verify each hit in context and record mitigations. Group auto-fixable style drift into one note.

### Severity conventions

| Severity | Meaning | Examples |
|---|---|---|
| CRITICAL | Exploitable now, or data loss/corruption | SQL injection, `pickle.loads`/`eval` on untrusted input, `shell=True` with user data, auth bypass |
| HIGH | Exploitable with preconditions, or production-breaking bug | path traversal, unsafe `extractall`, `random` for tokens, swallowed `CancelledError`, blocking call in async hot path, bare `except: pass` around critical logic, `verify=False` |
| MEDIUM | Correctness/maintenance risk, degraded ops | mutable default args, fire-and-forget tasks, unbounded `@cache` on user input, N+1 queries, missing lockfile in an app, no type checker in CI, edited applied migrations |
| LOW | Deviation from SOTA, friction, future risk | legacy typing forms, os.path usage, f-strings in log calls, flat layout in a library, bare `# type: ignore` |
| INFO | Worth knowing, no action forced | tooling consolidation opportunities, 3.13/3.14 features available after floor bump |

Confidence accompanies severity: **confirmed** (you traced the data flow) vs **suspected**
(pattern present, flow not fully traced — say what would confirm it).

### Finding format

Expands the compact row `file:line | rule | severity | effort | fix` (use that row form when
rolling findings up across several skills).

```
[SEVERITY/confidence] short title
  File: src/pkg/module.py:42 (absolute path in final report)
  Issue: what is wrong, in one or two sentences, with the data-flow if security-relevant
  Evidence: the offending line(s), quoted
  Fix: concrete change — code snippet or exact rule reference (rules/05 §2)
  Effort: trivial | small | medium | large
```

Group findings by severity, CRITICAL first. End with: counts per severity, the mechanical
sweep commands you ran, and explicit "checked and clean" areas (so absence of findings is
information, not omission).

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-tooling-project-setup.md) | Scaffolding, pyproject, uv locks (--frozen vs --locked), pylock.toml exports, PEP 723, src layout, Ruff, expiring suppressions, test exemptions, type checker, CI, 3.12–3.14 features and removals, free-threading |
| [rules/02](rules/02-typing-correctness.md) | API annotations, TypedDict/dataclass/Pydantic, Protocol/ABC, generics, Self, ParamSpec, Any leaks, in-band sentinels, assert_never, runtime validation |
| [rules/03](rules/03-idioms-pitfalls.md) | General Python, defaults, closures, comprehensions, resources, pathlib, EAFP, dataclasses/enums, itertools/functools, exceptions and uncatchable failures, JSON depth, logging, public APIs and deprecation |
| [rules/04](rules/04-async.md) | Every async def: TaskGroup/gather, blocking ORM, orphan tasks, timeout/cancellation, async generators, anyio, ContextVar/thread-local reset in finally |
| [rules/05](rules/05-security.md) | Untrusted inputs, subprocess, SQL, paths, archives, secrets, unsafe loading, reflection, SSRF/XML, temp files, permissions, crypto, remote trust, production debug switches/servers, raw t-strings, PEP 768, ctypes/cffi/C extensions |
| [rules/06](rules/06-performance.md) | Profiling, hot loops, NumPy/Polars, caching, threads/processes/asyncio, lazy imports and startup |
| [rules/07](rules/07-frameworks-testing.md) | FastAPI DI/models/async, Django queries/migrations, cookie flags, pytest, Hypothesis, CrossHair, -X dev in native CI. Load [sota-testing](../sota-testing/SKILL.md) for every logic build. |
| [rules/08](rules/08-supply-chain.md) | Dependencies, library defaults, hashes, locks, counted pip-audit, typosquats, adoption, install hooks, publishing credentials, provenance and static gates |
