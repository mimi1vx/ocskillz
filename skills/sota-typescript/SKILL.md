---
name: sota-typescript
description: >-
  Write, package, modernize, debug or audit TypeScript and JavaScript (.ts, .tsx, .js,
  .mjs). Covers Bun, Node.js, Deno, npm, pnpm, Yarn, package.json, tsconfig, bunfig,
  lockfiles, workspaces, Biome, ESLint, Prettier, tsc, strict types, validation,
  ESM/CJS, promises, cancellation, supply chain, performance, bun test and Vitest.
license: MIT
metadata:
  source: local synthesis from TypeScript, Bun, Node.js, and Biome documentation
  maintained-for: opencode
---

# SOTA TypeScript (2026)

## Local integration policy

Read `AGENTS.md`, `package.json`, the lockfile, `tsconfig.json`, the
formatter/linter config, and CI before changing code. For a **new** project the
defaults are Bun for runtime and package management, Biome for lint and format,
and `tsc --noEmit` as a separate type gate.

Preserve an **established** project's runtime, package manager, module format,
lint/format stack, and test runner unless migration is requested. A working
Node + pnpm + ESLint + Prettier + Vitest repository is a normal, supported
setup — it is not an audit finding, and neither is Deno, Yarn, npm workspaces,
Nx, or Turborepo. Findings are defects, not tooling preferences.

Verify current TypeScript, Bun, Node, and Biome releases and their config
schemas from the primary references below rather than trusting version numbers
or config keys embedded in these rules; this ecosystem's majors move fast and
config formats break across them.

This skill owns TypeScript/JavaScript semantics, tooling, and runner syntax.
`sota-testing` owns language-neutral test strategy, doubles, test data, and
suite health. `sota-code-security` owns cross-language security architecture.
`deep-performance-audit` owns baseline/profile/equivalence methodology.
`debug-loop` owns debugging sequence.

Read this entry fully, then only relevant rules. Verify checklist hits in code and trace
data flow before reporting.

## BUILD mode

1. Check runtime, `type/engines/exports`, `moduleResolution` and lockfile. Match the
   floor and module format. For scaffolding see
   [rules/01](rules/01-tooling-project-setup.md). Commit the lock; install frozen in CI.
   Justify dependencies against platform APIs and review install scripts. Extend one
   canonical `tsconfig` and lint base with package deltas only.
2. Require `strict` and `noUncheckedIndexedAccess`. Use distinct domain types. Allow
   `any` only at unavoidable boundaries; narrow immediately from `unknown`. Schema-parse
   network, filesystem, env, CLI and IPC data; prefer inferred types. Assertions never
   validate.
3. Own every promise. Propagate cancellation; every external await needs a timeout and
   `AbortSignal` path. Reject with `Error`, preserve `cause`; no empty catches or
   swallowed rejections.
4. No runtime `eval`/`new Function`, untrusted key merges or client secrets. Use argv
   arrays, resolve paths and verify containment, and allowlist outbound URLs.
5. Load `sota-testing` for logic; use the existing runner for behavior, errors, boundary
   parsing and cancellation. Apply production lint and review to tests, without blanket
   `any` exemptions.
6. Run configured type, lint/format and affected test gates. Defaults: `biome check .`,
   `tsc --noEmit` (separate CI gate even with bundlers), `bun test`. Profile before
   optimizing; benchmark representative work before and after to support claims.

## AUDIT mode

1. **Recon first.** Inventory runtime and version, package manager and
   lockfile, module format, `tsconfig` strictness, lint/format config and
   whether CI runs it, test runner, frameworks, and the trust boundaries
   (HTTP handlers, deserializers, subprocess and filesystem calls).
2. **Run the configured gates before supplemental tools.** The repository's own
   type-check, lint, and test commands are authoritative. Do not impose a new
   profile on a legacy repository and report the resulting noise as findings.
3. **Apply the relevant checklists.** Treat `rg` and linter output as a heat
   map. Confirm reachability and attacker control before escalating severity.
4. **Separate defects from preferences.** Report unsound types at boundaries,
   unhandled rejections, injection, prototype pollution, lockfile drift, and
   ESM/CJS breakage. Do not inflate formatting, package-manager, or framework
   choices into defects.
5. **Report evidence and confidence.** Quote the line, name the concrete
   failure mode, and distinguish a traced data flow from a pattern that still
   needs tracing.

### Severity conventions

| Severity | Meaning | Examples |
|---|---|---|
| CRITICAL | Direct compromise or destructive corruption | `eval`/`new Function` on request data, command injection via `exec`, prototype pollution reaching a sink, secret shipped in a client bundle |
| HIGH | Realistic exploit or production-breaking correctness failure | unvalidated input typed by assertion, path traversal, SSRF on a user-supplied URL, unhandled rejection crashing the process, floating promise dropping writes, lockfile not enforced in CI |
| MEDIUM | Latent defect or materially weakened defense | `any` at a trust boundary, missing timeout/cancellation on external I/O, `noUncheckedIndexedAccess` off, ESM/CJS interop landmine, type gate absent from CI, swallowed error without `cause` |
| LOW | Maintainability or hygiene risk | duplicated tsconfig instead of `extends`, unused exports, non-null assertions in ordinary code, `enum`/`namespace` in new code, lint config not enforced in CI |
| INFO | Useful observation without required action | toolchain consolidation opportunity, dependency that could be dropped for a platform API |

Severity scales with attacker control, privilege, reachability, and blast
radius. Confidence is **confirmed** when the flow was traced and **suspected**
when more evidence is required.

### Finding format

```text
[SEVERITY/confidence] short title
  Where: path/to/file.ts:42 (module/function)
  Issue: defect and relevant data or control flow
  Impact: concrete exploit, failure, compatibility, or operational cost
  Evidence: offending code and any observed behavior
  Fix: smallest specific correction; cite rules/NN section
  Effort: trivial | small | medium | large
```

Group findings by severity. End with commands run, rule files applied,
explicitly clean areas, and anything not reviewed.

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-tooling-project-setup.md) | Choosing a runtime or package manager; editing package.json, tsconfig, biome/eslint config, bunfig.toml, lockfiles, workspaces, project references, build or publish setup, or CI gates |
| [rules/02](rules/02-types-and-correctness.md) | Designing types and public APIs; strict-flag decisions, `unknown` narrowing, discriminated unions, branded types, generics, `satisfies`, declaration files, or schema validation at trust boundaries |
| [rules/03](rules/03-idioms-and-pitfalls.md) | Writing general TS/JS; ESM/CJS interop, module resolution, equality and coercion, dates and numbers, collections, immutability, error design, or platform APIs versus dependencies |
| [rules/04](rules/04-async-and-concurrency.md) | Anything with `async`; promise combinators, floating promises, cancellation and `AbortSignal`, timeouts, streams and backpressure, workers, event-loop blocking, or graceful shutdown |
| [rules/05](rules/05-security-supply-chain.md) | Handling untrusted input, URLs, paths, subprocesses, templates, or deserialization; secrets, prototype pollution, npm dependency and lockfile hygiene, install scripts, or provenance |
| [rules/06](rules/06-performance.md) | Investigating latency, throughput, memory, bundle size, startup, or serial awaits; benchmarking, profiling, or validating a performance claim |
| [rules/07](rules/07-frameworks-testing.md) | Writing or running tests and framework code: bun test / vitest mechanics, mocking and fake timers, coverage configuration, type-level tests, e2e wiring, and framework-specific traps. **Test strategy — suite shape, TDD, doubles, test data, flake policy — lives in `sota-testing`; load it for any build that writes logic. This file owns TypeScript runner mechanics only.** |



## Primary references

- https://www.typescriptlang.org/tsconfig/
- https://www.typescriptlang.org/docs/handbook/modules/reference.html
- https://bun.com/docs
- https://nodejs.org/docs/latest/api/
- https://biomejs.dev/guides/getting-started/
- https://github.com/tc39/proposals
