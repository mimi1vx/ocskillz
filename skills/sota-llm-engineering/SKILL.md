---
name: sota-llm-engineering
description: >-
  Build, change or audit LLM applications: chat, RAG, embeddings, vector search,
  reranking, agents, MCP, tool use, structured output, extraction, classification,
  prompts, context windows, token budgets, caching, grounding, hallucination evals,
  model routing, fine-tuning, cost, latency and tracing. For prompt injection and
  agent security see sota-code-security rules/08 and sota-sandboxing rules/05.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA LLM Engineering

## Local integration policy

Read repository instructions and preserve its established SDK and toolchain.
This skill owns LLM quality, evals, prompts, RAG, orchestration, and model
operations. `sota-code-security` owns prompt-injection and tool authorization,
`sota-sandboxing` owns execution isolation, `sota-privacy-compliance` owns PII
policy, and `sota-observability` owns generic telemetry foundations.

Treat model calls as variable, expensive RPCs. Require evals, validated grounded output,
bounded loops and traces; report rule violations by severity.

**Scope boundary:** this skill owns build quality. Prompt injection, the
lethal trifecta, tool-call authorization, and model-output-as-untrusted-data
live in [`sota-code-security` rules/08](../sota-code-security/rules/08-llm-ai-security.md); agent sandboxing/isolation lives in
[`sota-sandboxing` rules/05](../sota-sandboxing/rules/05-ai-agent-sandboxing.md); PII/regulatory handling lives in
[`sota-privacy-compliance`](../sota-privacy-compliance/SKILL.md). Reference them; don't re-derive them.

**Freshness rule:** model names, prices, context limits, and spec revisions in
these files were verified as of 2026-09-26 (upstream's last full verification sweep; a section may
carry a later date) and rot fast. When a decision hinges on a
specific model/price/limit, re-verify against provider docs or the project's
provider reference skill before encoding it. Write code
version-agnostically: model IDs and parameters in config, never inline.

## BUILD mode — eval-first by default

1. **Write the eval before the feature.** Before any prompt or pipeline work,
   produce a 20+ case golden set with graded criteria ([rules/01](rules/01-evals.md)). A feature
   without an eval is a prototype; treat requests to "just add an LLM call"
   as a request for an eval + a call.
2. **Start at the simplest tier.** Single call → structured output → workflow
   (code-orchestrated, deterministic) → agent. Escalate only when the eval
   shows the simpler tier failing ([rules/04](rules/04-agents-tools.md) has the decision gates).
3. **Defaults, not options.** Schema-constrained output with validation +
   bounded repair ([rules/02](rules/02-prompt-context-engineering.md)); hybrid retrieval with a golden retrieval set
   when RAG is needed ([rules/03](rules/03-rag-retrieval.md)); stop conditions + token/cost budgets on
   every loop ([rules/04](rules/04-agents-tools.md)); retries with jittered backoff, model IDs in config,
   per-call tracing ([rules/05](rules/05-production-engineering.md)).
4. **Structural over disciplinary.** Prefer designs where the bad variant
   can't be written: typed prompt templates instead of f-string soup,
   versioned prompts in repo, a single gateway module for all model calls
   that enforces tracing/budgets/retries centrally.
5. **When requirements force a deviation** (no eval data yet, latency forbids
   a judge, unbounded agent demanded), implement the rules file's documented
   mitigation and leave a `LLMENG:` comment stating the residual risk.
6. **Finish with the audit checklists.** Run the relevant rules files'
   end-of-file checklists against your own diff before declaring done.

## AUDIT mode — hunting quality violations

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

Process:

1. **Map the LLM surface**: every call site (grep `messages.create`,
   `responses.create`, `chat.completions`, `interactions.create`,
   `generateContent`/`generate_content`, `invoke`, raw `https://api.`),
   prompt templates, retrieval pipelines, agent loops, eval suites (or their
   absence), and the config/env that selects models.
2. **Sweep by rules file, prioritized**: 01 (evals — absence is the #1
   systemic finding), 04 (unbounded agents), 05 (cost/reliability), 02
   (prompt/output hygiene), 03 (RAG), 06 (data lifecycle), 07 (any harness
   that scores generated code).
3. **Check the negatives.** Missing controls are findings: no eval suite, no
   regression gate in CI, no `max_tokens`/iteration cap, no timeout, no
   fallback, no trace of prompt/completion/tokens, no schema on extraction,
   no retrieval metrics, judge never validated against humans.
4. **Trace, don't pattern-match.** Confirm the prompt actually renders what
   you think (run the template), confirm the parser actually handles refusals
   /truncation/`stop_reason`, confirm the "eval" actually gates merges rather
   than decorating a dashboard.
5. **Verify, then report.** State the concrete failure scenario (wrong answer
   shipped, runaway bill, silent regression on model bump). If unverified,
   say so and rate conservatively.

### Severity conventions

| Severity | Criteria | Examples |
|---|---|---|
| **Critical** | User-facing wrongness or unbounded damage with no detection/limit: consequential output (money, health, legal, code-exec) shipped with no eval and no human gate; agent loop with no iteration/cost cap; auto-upgraded model with no regression gate; prompt/completion logs leaking secrets or PII wholesale | `while True:` tool loop, no budget; prod extraction parsed with regex from free text feeding payments; `model="latest"` with zero evals |
| **High** | Silent quality/cost failure likely in normal operation: no eval suite on a shipped LLM feature; parse-and-pray JSON (no schema/validation); RAG with no retrieval eval or no grounding; judge-as-metric never validated; no retry/backoff/fallback on a user-facing path; cache-busting prompt structure tripling spend | `json.loads(response.text)` with no repair/reject path; timestamp interpolated at top of system prompt; recall@k never measured |
| **Medium** | Degraded quality/efficiency or weakened safeguards: golden set <20 cases or stale; eval not in CI; no pairwise/error analysis discipline; missing `stop_reason` handling; unpinned embedding model version; few-shot examples contradicting instructions; no streaming on long user-facing outputs | Eval exists but only run manually; chunking by fixed chars across tables; temperature/params copy-pasted without rationale |
| **Low** | Hygiene/debt: prompts unversioned outside repo; no token-count telemetry; missing batch API on offline workloads; verbose few-shot inflating cost; TODO repair loops | Prompt edited in a dashboard, not git; offline summarizer paying real-time prices |

Adjust one band up/down for context: consequential domain (↑), internal
prototype behind a flag (↓), volume/blast radius (↑ at scale), compensating
human review (↓).

### Finding format

```
[SEVERITY] <title>
File: <path>:<line>
Rule: rules/<NN> §<section>
Failure scenario: <what concretely goes wrong, for whom, at what scale/cost>
Evidence: <code/config/trace anchoring the claim>
Fix: <specific change, referencing the rules/ pattern>
```

Order Critical→Low; lead with an executive summary (counts, worst finding,
systemic themes — "no evals anywhere" is one systemic finding, not twenty).

## Rules index

| File | Read this when... | Topics |
|---|---|---|
| [rules/01](rules/01-evals.md) | Start every feature, model/prompt change or quality review here | Golden sets, assertions/rubrics/pairwise, judge validation and bias, offline/online, CI, production sampling, errors and contamination. Reject blind or saturated metrics; compare paired cases and count transitions both ways, never just totals. |
| [rules/02](rules/02-prompt-context-engineering.md) | Prompts, extraction, classification, parsing and cache misses | Instruction placement, inline schemas, few-shot selection, budgets, cache prefixes, safe interpolation, versioning, rot, structured output validation/repair. Salvage valid records and log drops; check constant columns for key mismatch. |
| [rules/03](rules/03-rag-retrieval.md) | Document Q&A, vector DBs and wrong/stale answers | RAG vs long context vs tuning, chunks, embedding versions, hybrid search/rerank, query rewriting, recall@k, citations, invalidation, immutable security metadata, outlier quarantine, expiry, poisoning resistance and agentic retrieval. |
| [rules/04](rules/04-agents-tools.md) | Tool calls, loops, MCP or multiple agents | Workflow choice, tool descriptions/schemas, scope, idempotency, actionable errors, compaction, memory, MCP spec status, multi-agent costs, human gates, budgets and stopping conditions. |
| [rules/05](rules/05-production-engineering.md) | Production choices, dashboards, cost/latency and rollout | Routing, tiers, provider abstractions, fallback, streaming, parallelism, caching, batch APIs, budgets, 429/529 backoff, tracing, degradation, kill switch, pinning, shadow/A/B releases, C2PA and likeness consent. |
| [rules/06](rules/06-data-lifecycle.md) | Tuning, feedback, embedding migrations and retention | Prompt/RAG alternatives, curation, filtering, reward hacking, poisoned feedback, label logs, feedback-to-evals, index migration, PII in prompts/logs and provider retention. |
| [rules/07](rules/07-code-generation-evals.md) | Generated-code harnesses and benchmark comparisons | Protect graders, score manipulation zero, unbiased pass@k (n ≥ k), held-out vs visible suite validation, oracles, bounded equivalence, correctness plus security, dependency/API resolution, deterministic checks before judges, mergeability, harness effects, contamination and paired intervals; no weighted composite. |

## Top-10 non-negotiables

Violations are findings regardless of context; in BUILD mode they are never
acceptable shortcuts:

1. Gate shipping on one-command CI evals with versioned golden cases and graded criteria.
2. Run evals before merging any prompt, model or parameter change.
3. Validate judges against human labels for agreement and bias before trusting scores.
4. Schema-constrain machine outputs via structured output/tools; validate and bound
   repair or reject.
5. Label and delimit untrusted user/retrieved data in typed slots; never interpolate
   into instructions ([security](../sota-code-security/rules/08-llm-ai-security.md)).
6. Bound iterations, tokens, cost and time; require human gates on consequential actions.
7. Measure golden retrieval recall@k. Cite sources or refuse unsupported answers.
8. Trace every call against eval/run IDs: redacted prompt/completion, tokens, latency,
   model ID, cache hits and cost.
9. Pin production versions; gate shadow or A/B rollouts with evals.
10. For 429/529/timeouts use budgeted jittered exponential backoff respecting
    retry-after. Require idempotent retried writes and outage fallback.
