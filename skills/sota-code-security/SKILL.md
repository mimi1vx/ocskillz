---
name: sota-code-security
description: >-
  Build or modify code crossing trust boundaries, audit security or verify existing
  controls actually enforce policy (including shell and CI gates). Covers endpoints,
  authentication, authorization, sessions, JWT/OAuth, uploads, payments, tenant
  isolation, secrets, crypto/TLS, parsers, feeds, CLI/exec, LLM tools, validation,
  injection, XSS, CSRF, SSRF, IDOR, deserialization, webhooks, rate limits, fail-open
  and business logic flaws (OWASP/CWE).
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Code Security

Read repository instructions and preserve established tooling unless migration
is requested. This skill owns application vulnerabilities and authorization;
`sota-sandboxing` owns process/container isolation and
`sota-privacy-compliance` owns regulatory interpretation and data rights.

Apply the OWASP/CWE rules as implementation defaults and report violations by severity.
Treat inputs as hostile until validated, all outputs (including errors, logs and model
context) as adversary-readable, and require explicit authorization in code for every
privileged action.

## BUILD mode — secure-by-default while writing code

1. **Identify trust boundaries first.** Before writing a handler/parser/job,
   name what crosses in (user input, third-party content, model output, file
   bytes) and what authority the code wields. Pick the relevant rules files
   from the index below and follow them as you write — not as a review pass.
2. **Defaults, not options.** Use the rules' default choices without being
   asked: parameterized queries, argv-exec, argon2id, AEAD via libsodium-class
   libraries, `__Host-` cookies, allowlist DTOs (`extra=forbid`), deny-by-default
   route policy, per-principal rate limits, timeouts on every outbound call. Abuse that rate
   limits do not stop (fake signups, scraping, credential stuffing at low rate): [rules/19](rules/19-anti-automation-and-abuse.md).
3. **Structural over disciplinary.** Prefer designs where the insecure variant
   cannot be written: ownership predicates inside queries, RLS for tenancy,
   typed Secret wrappers with masked repr, central crypto/authz modules, logger
   redaction filters. If safety depends on every future dev remembering a rule,
   redesign.
4. **Never hand-roll** crypto, session machinery, password hashing, JWT/OAuth
   protocol steps, HTML sanitizers, or auth token schemes. Compose vetted
   libraries per [rules/02](rules/02-authentication.md), [rules/17](rules/17-sessions-and-tokens.md) and [rules/04](rules/04-cryptography.md).
5. **When requirements force a deviation** (e.g. shell-out unavoidable, CORS
   must reflect origins), implement the rules file's documented mitigation
   stack and leave a `SECURITY:` comment stating the residual risk.
6. **Every control must be falsifiable.** For each control you add, ask: *if
   this were silently a no-op, would anything observable differ?* If nothing
   would — no log, no metric, no failing test — the control is not finished.
   Assert on real loaded artifacts (not `exists()`), fail closed *and* loudly,
   never truncate what you are about to inspect or parse, and make degradation
   a distinct, metered state. [rules/10](rules/10-silent-control-failure.md) is the full catalog.
7. **Read a guard's history before changing it.** Before editing code that validates,
   escapes, authorises, bounds or rate-limits, find why it is there: `git log -L
   <start>,<end>:<file>` or `git log -S'<guard expression>'` on the guard lines (`--follow`
   tracks renames only, not a guard moved between files), plus the project's advisories. A
   guard that looks redundant can be a past fix. **Check `git rev-parse
   --is-shallow-repository` first**: a shallow clone (CI and agent sandboxes often are) hides
   the commit that added the guard, and an empty history is not "no reason for this check".
8. **Finish with the file's audit checklist.** Before declaring code complete,
   run the relevant rules files' end-of-file checklists against your own diff;
   fix every "no".

## AUDIT mode — hunting vulnerabilities against these rules

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

Process:
1. **Map the attack surface**: entry points (routes, GraphQL resolvers, queue
   consumers, cron jobs, WS/gRPC, webhooks, file ingestion, LLM tool loops),
   secrets locations, authz enforcement points, outbound fetchers. Read the
   **framework's side too** — its security configuration, the middleware chain
   and the base classes handlers inherit from — because much enforcement (and
   much of its absence) lives there, not in application code. Where the built-in
   authorization component cannot express a requirement, expect explicit custom
   logic; its absence is a finding. OWASP: Authorization Cheat Sheet, Code Review Guide v2.
2. **Sweep by rules file**, prioritized: 03 (authz) and 01 (injection) find the
   most criticals; then 02 (+17 sessions/tokens), 05 (+20 headers, 21 uploads),
   08 (+23 LLM supply chain), 04 (+22 constant time), 07, 06, then 09, 18 and 19;
   10 (silent no-ops) is step 5's pass over whatever the others confirmed exists.
   For each file, grep-drive the hunt from its named sinks/APIs (e.g. `shell=True`, `dangerouslySetInnerHTML`,
   `verify=False`, `pickle.loads`, `merge(`, `Object.assign(.*req.body`,
   `permit!`, `algorithms=` absent near `jwt.`).
3. **Trace, don't pattern-match**: confirm untrusted data actually reaches the
   sink and no upstream boundary neutralizes it. Report the full source→sink
   path. A reachable sink with attacker data = finding; an unreachable one =
   note as hardening debt, Low.
4. **Check the negatives**: missing controls are findings too — absent rate
   limiting, absent CSRF tokens, absent tenant predicate, absent timeout,
   absent security headers. Use each rules file's audit checklist as the
   completeness gate; every "no" answer becomes a finding or an accepted risk.
5. **Check the inert**: a control that is *present* but does nothing is invisible
   to steps 2–4, because the code is not wrong — it is a no-op. Run [rules/10](rules/10-silent-control-failure.md) as
   its own pass over every control the sweep confirmed exists: swallowed
   exceptions, weak existence checks, truncation into an inspector or out of a
   generator, degradation that never logs, and tests that pass against a
   no-op'd body — [rules/16](rules/16-where-no-ops-hide.md) is the catalogue of shapes, [rules/14](rules/14-control-not-in-force.md) the control not in
   force, [rules/13](rules/13-context-dependent-silence.md) the context-dependent classes, [rules/12](rules/12-verifying-the-verifier.md) the mutation probe that
   proves one. Sweep with [rules/11](rules/11-dead-path-diagnostics.md) to decide where to look, then close with
   **[rules/15](rules/15-instruments-and-guards.md)** on the tools that produced your findings — an unvalidated
   instrument has produced none.
6. **Verify, then report.** No speculative findings: state the concrete exploit
   scenario; if exploitability is uncertain, say what's unverified and rate
   conservatively. Absence claims ("no instances of X") need a wider search and
   a second method than presence claims do.

### Severity conventions (CVSS-style impact mapping)

| Severity | CVSS band | Criteria | Examples |
|---|---|---|---|
| **Critical** | 9.0–10.0 | Unauthenticated (or trivially authenticated) remote compromise of confidentiality/integrity at scale: RCE, SQLi dumping the DB, auth bypass, cross-tenant read/write, secrets in public repo/client bundle | `pickle.loads(request.body)`; JWT `alg` not pinned; reflected-Origin CORS with credentials; tenant_id from request param |
| **High** | 7.0–8.9 | Single-user-scoped compromise or privileged-precondition full compromise: IDOR on sensitive objects, stored XSS, SSRF reaching metadata, authenticated command injection, session fixation, missing object-level authz | Ownership check missing on `GET /documents/{id}`; `dangerouslySetInnerHTML` on user bio; upload served executable from app origin |
| **Medium** | 4.0–6.9 | Meaningful weakening requiring chaining or limited impact: CSRF on non-critical state, ReDoS/resource exhaustion, missing rate limit on login, verbose errors leaking internals, weak-parameter argon2/bcrypt, missing security headers on sensitive pages, log injection | No lockout on login; stack traces in prod 500s; `SameSite` unset with no CSRF token but Origin checked |
| **Low** | 0.1–3.9 | Hardening gaps and defense-in-depth misses with no direct exploit: missing `__Host-` prefix, `Server` header exposure, report-only CSP, unmasked PII in internal logs, missing `Vary: Origin` | Cookie lacks prefix; HSTS missing includeSubDomains; EXIF not stripped |

Adjust one band up/down for context: data sensitivity (health/financial ↑),
internet-exposed vs internal-only (↓ one max — network position is not identity),
existing compensating control (↓), trivially scriptable at scale (↑). A
compensating control lowers the band; it never closes the finding as won't-fix —
the defect still gets fixed, because the control in front of it can be changed,
removed or bypassed later. OWASP: Code Review Guide v2.

### Finding format

```
[SEVERITY] <title>
File: <path>:<line>            (every claim anchored to file:line)
CWE: CWE-<id> (<name>)         (omit only if genuinely unmapped)
Source → Sink: <where attacker data enters> → <dangerous operation>
Exploit scenario: <concrete attacker story: who, sends what, gets what>
Fix: <specific change, referencing the rules/ section with the pattern>
```

Order the report Critical→Low; lead with a one-paragraph executive summary
(counts by severity, worst finding, systemic themes). Group repeated instances
of one weakness into a single finding listing all locations.

## Rules index

| File | Topics | Read this when... |
|---|---|---|
| [rules/01](rules/01-input-injection.md) | External inputs and handlers | Canonicalization, allowlists, SQL/NoSQL, commands/argv, paths/Zip Slip, SSRF/DNS, XML/XXE, templates, deserialization, prototype pollution, regex cost |
| [rules/02](rules/02-authentication.md) | Identity and transaction approval | Signup/login, Argon2id, automated abuse, SSO/OAuth/OIDC/PKCE, MFA/TOTP, recovery, passkeys, LDAP empty bind, non-downgradable step-up and signing what was displayed |
| [rules/03](rules/03-authorization.md) | Access control (start audits here) | Client IDs, IDOR/BOLA, default deny, function permissions, RBAC/ABAC/ReBAC, tenant RLS, service trust and confused deputies |
| [rules/04](rules/04-cryptography.md) | Crypto, tokens, TLS and secrets | Encryption, signing, hashing, AEAD, X25519, Ed25519, authenticate and validate peer keys, nonces, CSPRNG, rotation/KMS, certificate checks and CI secrets; comparison → 22 |
| [rules/05](rules/05-web-security.md) | Browser-facing code | Contextual encoding, Trusted Types, CSP nonces, CSRF, CORS, clickjacking, headers, cookie flags/prefixes; uploads → 21 |
| [rules/06](rules/06-memory-resource-safety.md) | Memory, resources and races | Binary formats, sizes/money, overflow, bounds, C APIs, unsafe/FFI, native library paths, decompression, timeouts, rates, shedding, TOCTOU and temporary files |
| [rules/07](rules/07-data-exposure.md) | Errors, logs and responses | Prevent leaks, oracles, log injection, mass assignment, excess fields and production debug exposure. Redact and name security events and in-app detection points. |
| [rules/08](rules/08-llm-ai-security.md) | LLM applications and tools | Prompt injection, lethal trifecta, dual models/taint, authorization and human review, untrusted outputs, RAG ACLs, agent/tool message authentication, schema, replay and delegation; platform → 23 |
| [rules/09](rules/09-untrusted-data-ingestion.md) | Untrusted ingestion | Feeds, scraping, uploads, webhooks/APIs, RAG corpora, email and imports. Provenance/taint, broker integrity, isolated parsing, MIME/polyglots, AV, archive/pixel/decompression caps, rates, deadlines and quarantine/DLQ |
| [rules/10](rules/10-silent-control-failure.md) | Before trusting any control | Falsify claims including green tests, banners, enabled config and absence. Check degradation, empty rules, swallowed failures, ignored keys, defaults, early exits and truncation. See 12 for probes, 14 for missing enforcement and 16 for silent no-ops. |
| [rules/11](rules/11-dead-path-diagnostics.md) | System sweeps and zero findings | Run CI/hook/runbook scripts before reading them. Check duration, denominators, mixed populations, scale deltas, telemetry, stripped assertions, fix execution and metamorphic liveness. Watch DONE/NOT-DONE/GONE/UNKNOWN (GONE is terminal); classify ACTIVE/LATENT/REFUTED. Diagnose via 13; verify instruments via 15. |
| [rules/12](rules/12-verifying-the-verifier.md) | Adding or reviewing a control | Mutation probes: assert pattern before writing, verify mutation landed and path ran; test allow as well as deny. Prefer built-in self-tests. Check verifier integrity, run a copy the constrained principal cannot edit and account for protocols where silence means allow. |
| [rules/15](rules/15-instruments-and-guards.md) | Before reporting findings or numbers | Check instruments, even new harnesses and implausible successes. Require CI known-bad floor, known-good ceiling, negative controls, fatal failure, samples before counts and fallible inputs. Inspect watchers, self-evidence, hidden guard reasons, weak predicates, nested gates, survivor denominators and per-target 100% kill claims. Disclose post-result changes. |
| [rules/16](rules/16-where-no-ops-hide.md) | After 10: silent control catalog | Sixteen shapes including weak existence checks, degraded dependencies, swallowed errors, inspector truncation, inactive controls, inert flags and masking aggregates |
| [rules/17](rules/17-sessions-and-tokens.md) | Sessions and tokens | Session cookies, fixation, idle/absolute deadlines, revoke-all, remember-me selector/validator, JWT algorithms/claims, lifetime, storage, refresh rotation and reuse detection |
| [rules/18](rules/18-tamper-evident-logs.md) | Audit-grade or immutable records | Keyed chains vs hashes, external anchoring, integrity vs completeness, segmented ledgers |
| [rules/19](rules/19-anti-automation-and-abuse.md) | Automated business abuse | Signup, login, multi-accounting, CAPTCHA, proof of work, checkout, promotions, referrals, trials, inventory, payments and crawler identity (DNS, IP ranges, Web Bot Auth) |
| [rules/20](rules/20-browser-response-hardening.md) | Browser response delivery | App/proxy/CDN headers exactly once on every status, HSTS rollout/preload, Fetch Metadata isolation, XS-Leaks, infrastructure diagnostics; baseline → 05 |
| [rules/21](rules/21-file-uploads.md) | File receipt, storage and serving | Validate content, rename server-side, cap before buffering, isolate non-executable storage on a separate origin and handle SVG |
| [rules/22](rules/22-constant-time-comparison.md) | Any secret comparison or constant-time claim | Tokens, MACs, OTPs; verify emitted code, secret-dependent division and strength reduction across architectures and optimization levels |
| [rules/23](rules/23-llm-platform-supply-chain.md) | Models and MCP dependencies | Weights/adapters as code, prompt and guardrail versioning, server supply chain beyond pinning, agent/MCP risks and prompt/completion logs |
| [rules/13](rules/13-context-dependent-silence.md) | After 11 diagnostics or single-environment results | Scale thresholds, stale cache keys, sample-specific formats, implicit producer/consumer contracts (diff unconsumed model keys at runtime), location-dependent filters |
| [rules/14](rules/14-control-not-in-force.md) | When the control body looks correct | Check shipped artifacts, triggers, report-only modes, instructions vs enforcement, partial coverage, quantifiers, neighboring overrides and evidence for numbers and verification labels. Separate discovery from collection; prove repair by output delta. |

## Top-10 non-negotiables

Violations of these are findings regardless of context; in BUILD mode they are
never acceptable shortcuts:

1. **Every SQL/NoSQL value parameterized** — no string-built queries, raw-query
   escape hatches audited, identifiers allowlist-mapped. (CWE-89)
2. **No shell string execution** — argv arrays only, `--` separators, no
   `shell=True`/`exec(string)`. (CWE-78)
3. **No native deserialization of untrusted data** — no pickle /
   ObjectInputStream / unserialize / Marshal / yaml.load; data-only formats +
   schema. (CWE-502)
4. **Object-level authz on every ID the client supplies** — ownership/tenant
   predicate inside the query, deny by default, 404 for unauthorized. (CWE-639/862)
5. **Passwords only as argon2id (or scrypt/bcrypt) hashes** at current
   parameters; login/reset rate-limited with uniform errors. (CWE-916/307)
6. **JWT verification pins algorithms and checks `exp`/`iss`/`aud`**; OAuth is
   Authorization Code + PKCE with exact redirect URIs; tokens never in
   localStorage or URLs. (CWE-347)
7. **No hardcoded or client-shipped secrets, no disabled TLS verification** —
   CSPRNG for all tokens, constant-time comparison for all secret checks.
   (CWE-798/295/330/208)
8. **All user-influenced output encoded/sanitized for its sink** — HTML context
   encoding + allowlist sanitizer for rich text; applies equally to LLM output.
   (CWE-79)
9. **Outbound fetch of user-supplied URLs gets full SSRF defense** — scheme
   allowlist, post-resolution private-IP block, pinned connection, redirect
   re-validation. (CWE-918)
10. **LLM tool calls authorized in code against the human principal** —
    session-bound scoping, schema-validated arguments, human confirmation for
    irreversible actions; prompts are never the security boundary. (CWE-863)
