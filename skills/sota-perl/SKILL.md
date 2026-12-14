---
name: sota-perl
description: >-
  Write or review Perl 5 (.pl, .pm, .t), CPAN distributions, cpanfile and
  dependencies. Covers cpm, Carton, Carmel, cpanm, perltidy, Perl::Critic,
  Test2/prove, Moo, DBI, Mojolicious, IO::Async, security, profiling, packaging and
  CI.
license: MIT
metadata:
  source: local synthesis from Perl and CPAN documentation
  maintained-for: opencode
---

# SOTA Perl 5 (2026)

## Local integration policy

Read `AGENTS.md`, `cpanfile`, distribution metadata, lock/snapshot files, CI,
and the declared minimum Perl before changing code. For a new project, use a
currently supported stable Perl, `cpanfile`, current `cpm`, perltidy, a
curated Perl::Critic profile, and Test2/prove. Preserve an established
project's Perl floor, installer, authoring system, style, and test framework
unless migration is requested. A working Carton, Carmel, cpanm, Dist::Zilla,
Minilla, Test::More, Moo/Moose, or framework-specific workflow is not a
finding merely because another tool is newer.

Verify current releases and support status from `perlpolicy`, perl.org, and
MetaCPAN instead of relying on version numbers embedded here. As of July
2026, Perl 5.44 is current stable, 5.42 is previous stable, and 5.40 receives
security fixes; that state will change.

This skill owns Perl semantics and runner/tool syntax. `sota-testing` owns
language-neutral test strategy, `sota-code-security` owns cross-language
security architecture, and `deep-performance-audit` owns performance
baselining and equivalence proof.

Read this entry fully, then only relevant rules. Verify checklist hits in code and trace
data flow before reporting.

## BUILD mode

1. Check `use VERSION`, metadata, CI, `.perl-version` and `perl -V`. Test the minimum;
   target supported stable Perl for new apps and the oldest needed floor for libraries.
   Use `v5.36+` where possible; no accidental experimental features or `:all`.
2. Declare dependencies in `cpanfile` or canonical metadata. Deploy apps from committed
   snapshots in clean matching environments; publish tested library ranges. Update
   `CPAN::Audit`, check database age and audit interpreter and dependencies.
3. Use lexical variables/handles, supported signatures, references for structures and
   documented context, return and error contracts. Distinguish false from undefined.
   Require three-argument `open` with deliberate `:encoding(UTF-8)` or `:raw`; check
   `open`, writes, close and pipe status. Decode strictly and encode output; decide
   normalization, malformed bytes, ASCII protocols and grapheme semantics explicitly.
4. Bind SQL, allowlist authorized identifiers and define rollback. No hostile objects,
   string `eval`, `s///ee`, `Storable` thaw/retrieve, YAML object tags, symbolic
   references or unchecked paths across trust boundaries. Taint is no sandbox.
5. Use list-form `system`/`exec` or multi-argument pipe `open`, trusted absolute paths,
   `--` before user operands and checked status. Reap children, close unused
   descriptors, bound queues/fan-out, set deadlines and handle cancellation and partial
   I/O on the existing loop.
6. **Test behavior.** Use the project's existing Test2/Test::More stack and
   `prove`; add focused tests for error paths, context-sensitive APIs,
   malformed bytes, and trust boundaries. Load `sota-testing` when writing
   non-trivial logic.
7. **Verify with project gates.** At minimum, syntax-check changed Perl,
   format/lint with the configured profiles, run relevant tests, and audit
   dependencies when manifests changed. New-project defaults are `perl -c`,
   `perltidy --assert-tidy`, `perlcritic`, `prove -lr t`, and `cpan-audit`.
8. Before optimizing, profile representative work with NYTProf and observe
   DB/network latency separately. Benchmark equivalents and guard behavior with tests.

## AUDIT mode

1. **Recon first.** Inventory Perl versions, `.pl`/`.pm`/`.t` and XS files,
   dependency declarations/snapshots, build system, CI, frameworks, DBI,
   subprocesses, deserializers, and event loops. Run `perl -V` when the active
   interpreter matters.
2. **Run configured gates before supplemental tools.** Existing test, tidy,
   critic, author-test, and dependency-audit commands are authoritative. Do
   not silently impose a new profile on a legacy repository.
3. **Apply relevant checklists.** Treat grep and Perl::Critic output as a heat
   map. Validate reachability, input control, mitigations, platform behavior,
   and the declared Perl floor.
4. **Separate defects from preferences.** Report injection, data loss,
   context bugs, unreaped children, broken cancellation, and unsupported
   syntax. Do not inflate alternate formatting, OO, installer, or authoring
   choices into defects.
5. **Report evidence and confidence.** Quote the relevant line, explain the
   concrete failure mode, and distinguish confirmed data flow from a pattern
   that still needs tracing.

### Severity conventions

| Severity | Meaning | Examples |
|---|---|---|
| CRITICAL | Direct compromise, arbitrary code, or destructive corruption | untrusted string `eval`, executable object deserialization, SQL injection, shell injection in a privileged process |
| HIGH | Realistic exploit or production-breaking correctness failure | two-argument `open` on user input, traversal/TOCTOU, leaked secrets, unreaped process storm, unbounded hostile-input regex, unsupported syntax on the declared floor |
| MEDIUM | Latent defect or materially weakened defense | ambiguous context contract, swallowed `$@`, partial async operation reused after timeout, unlocked application deploy, no dependency audit, encoding-boundary loss |
| LOW | Maintainability, portability, or hygiene risk | broad exports, package globals, unscoped critic suppression, undocumented experimental feature, missing author check |
| INFO | Useful observation without required action | optional tool consolidation, future floor-bump opportunity |

Severity scales with attacker control, privilege, reachability, and blast
radius. Confidence is **confirmed** when the flow was traced and **suspected**
when more evidence is required.

### Finding format

```text
[SEVERITY/confidence] short title
  Where: path/to/file.pm:42 (package/subroutine)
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
| [rules/01](rules/01-tooling-project-dependencies.md) | Selecting Perl/tooling; editing cpanfile, snapshots, Makefile.PL, dist.ini, minil.toml, perltidy/critic config, dependency installs, or project layout |
| [rules/02](rules/02-semantics-idioms.md) | Writing general Perl; handling context, truthiness, references, signatures, regexes, Unicode, filehandles, scoping, or language-version compatibility |
| [rules/03](rules/03-modules-apis-oo-errors.md) | Designing modules, exports, public APIs, Moo/Moose or blessed objects, exceptions, cleanup, logging, and compatibility |
| [rules/04](rules/04-concurrency-async-processes.md) | Forking, subprocess supervision, IPC, signals, threads, IO::Async/Future, Mojo promises, timeouts, cancellation, or graceful shutdown |
| [rules/05](rules/05-security-supply-chain.md) | Handling untrusted input, files, SQL, commands, regexes, Unicode identifiers, deserialization, secrets, CPAN installs, or security audits |
| [rules/06](rules/06-performance.md) | Investigating speed, memory, startup, regex, DBI, serialization, allocation, XS, benchmarks, or performance claims |
| [rules/07](rules/07-testing-ci-packaging.md) | Writing/running tests, coverage, property/fuzz checks, CI matrices, CPAN metadata, author/release tests, tarballs, PAUSE releases, or provenance |

## Primary references

- https://perldoc.perl.org/perlpolicy
- https://perldoc.perl.org/perlstyle
- https://perldoc.perl.org/perlsec
- https://perldoc.perl.org/feature
- https://security.metacpan.org/
- https://metacpan.org/
