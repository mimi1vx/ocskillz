---
name: sota-privacy-compliance
description: >-
  Design or audit privacy and compliance controls for personal data: GDPR, PII,
  consent, minimization, retention, deletion, DSAR export, anonymization,
  pseudonymization, residency, breach response, SOC 2, ISO 27001, HIPAA, PCI DSS, EU
  AI Act and audit evidence.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Privacy & Compliance Engineering

Read repository instructions first. This skill owns personal-data inventory,
privacy-by-design, user-rights machinery, and compliance evidence;
`sota-code-security` owns technical security controls and `sota-observability`
owns telemetry pipelines.

Implement controls in schemas, TTLs, IAM and CI. **Engineering guidance, not legal
advice.** Recheck jurisdiction, deadlines and status against primary sources (baseline
2026-09-26 unless dated later). Refer lawful basis, contracts and breach reportability
to counsel or the DPO.

**Related skills — reference, don't duplicate:**
- `sota-observability` — log redaction and PII-safe telemetry pipelines
- `sota-code-security` — vulnerability management and technical security controls
- Database mechanics, secrets management, threat modeling, and DevSecOps are
  covered in more depth by dedicated guidance outside this skill.

## BUILD mode

When designing or implementing systems that touch personal data:

1. **Inventory first.** Before writing a schema or integrating a vendor, classify
   every field you intend to collect and record where it flows ([rules/01](rules/01-data-inventory-classification.md)). The
   cheapest control is the field you never store.
2. **Annotate at the source.** Schemas, structs, and API contracts carry
   classification and purpose annotations; tooling derives the data map from code,
   not the other way around ([rules/01](rules/01-data-inventory-classification.md), [rules/02](rules/02-privacy-by-design.md)).
3. **Build user rights as features, not afterthoughts.** Export, deletion, and
   consent are product capabilities with APIs, state machines, and tests — design
   them with the first table, because retrofitting deletion into a 200-table
   schema with denormalized copies is a quarter-long project ([rules/03](rules/03-consent-and-user-rights.md)).
4. **Automate retention.** Every datastore gets a TTL, lifecycle rule, or
   partition-drop schedule at creation time. "We'll clean it up later" is how
   seven-year-old PII ends up in a breach disclosure ([rules/03](rules/03-consent-and-user-rights.md)).
5. **Emit evidence as a byproduct.** Access reviews, change approvals, and config
   baselines should fall out of normal engineering workflow (PRs, IaC, IdP logs)
   so audits are queries, not scrambles ([rules/05](rules/05-audit-ready-engineering.md)).
6. **Know your regimes.** Check [rules/04](rules/04-regulatory-landscape.md) for which regulations the system triggers
   (data types × subjects' locations × sector) before architecture freezes — data
   residency and breach-clock requirements shape topology.

## AUDIT mode

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

When reviewing an existing codebase/infrastructure for privacy and compliance gaps:

**Process:** (1) Build or obtain the data inventory — grep schemas, API payloads,
log statements, analytics events, object storage for personal data ([rules/01](rules/01-data-inventory-classification.md) has
discovery patterns). (2) Trace lifecycle per data category: collection → purpose →
storage → sharing → retention → deletion. (3) Test user rights paths end-to-end
(does deletion actually propagate?). (4) Check evidence trails for auditable
controls. (5) Map findings to applicable regimes ([rules/04](rules/04-regulatory-landscape.md)).

**Severity conventions:**

| Severity | Meaning | Examples |
|---|---|---|
| CRITICAL | Active violation with regulatory/breach exposure; fix now | PII in world-readable bucket; deletion endpoint that doesn't delete; special-category data collected without any consent record; cardholder PANs stored unencrypted in app DB |
| HIGH | Violation likely under normal operation or on first DSAR/audit/breach | No deletion propagation to backups/analytics; consent not versioned or not propagated to processors; no retention enforcement anywhere; PII in logs shipped to third party without DPA |
| MEDIUM | Gap that degrades posture or audit readiness | Classification annotations missing; data map stale/manual; soft-delete only with no purge job; access reviews manual and undocumented |
| LOW | Hardening/hygiene | Cookie banner lacks granular toggles; export format not machine-readable; missing purpose comments on schema fields |

**Finding format:**

```
[SEVERITY] <title>
Location: <file:line / table / bucket / service>
Data: <what personal data, what classification tier>
Regimes: <GDPR Art. X / CCPA / HIPAA / PCI DSS req N / SOC 2 CC-N — as applicable>
Issue: <what is wrong, lifecycle stage affected>
Impact: <realistic consequence: fine exposure, breach scope, audit failure, DSAR failure>
Fix: <concrete engineering remediation>
Evidence: <how you verified — query, code path, test>
```

Report findings grouped by data lifecycle stage (collection / storage / sharing /
retention / deletion), not by file — that is how regulators and auditors think.

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-data-inventory-classification.md) | Starting any privacy work; building/auditing a data map; defining classification tiers; hunting PII in schemas, logs, buckets, backups, analytics; mapping flows to processors |
| [rules/02](rules/02-privacy-by-design.md) | Designing schemas/APIs that touch personal data; minimization and purpose limitation in code; choosing pseudonymization vs anonymization vs tokenization; exposing aggregate stats; evaluating re-identification risk; anti-bot fingerprinting; blocking remote content (IP leakage, HTML email); duress/panic mode for at-risk users |
| [rules/03](rules/03-consent-and-user-rights.md) | Building consent management, cookie/tracker governance, DSAR export, deletion (hard/soft/crypto-shred + propagation), or retention automation; auditing whether user rights actually work |
| [rules/04](rules/04-regulatory-landscape.md) | Determining which regimes apply; GDPR engineering mechanics (lawful basis, transfers, DPIA, 72h); US state laws; HIPAA; PCI DSS 4.x scoping; EU AI Act timeline; DORA/NIS2; data residency architecture; children's and minors' data (COPPA, age signals) |
| [rules/05](rules/05-audit-ready-engineering.md) | Preparing for SOC 2 / ISO 27001; automating evidence; mapping controls to engineering practice; vendor/subprocessor management; policy-as-code; avoiding common audit findings |
| [rules/06](rules/06-incident-breach-readiness.md) | Building breach response capability; classification (is it reportable?); notification clocks per regime; forensics-friendly logging without privacy violations; post-incident obligations |

## Top 10 non-negotiables

1. Map every personal field to classification, purpose, owner, retention and downstream systems.
2. Minimize collection. Delete fields without documented purpose.
3. Delete across primaries, replicas, caches, indexes, analytics and ML training sets;
   expire or crypto-shred backups. Soft deletion alone is a finding.
4. Automate and monitor TTLs, lifecycle rules or partition drops.
5. Record granular revocable consent with time, policy version and scope; never infer it
   or reduce it to a flag. Check at use and propagate revocations to processors.
6. Exclude PII from logs, URLs and analytics unless classified, redaction-tested and
   retention-bounded ([telemetry](../sota-observability/SKILL.md)).
7. Treat linkable pseudonyms as personal data. Verify re-identification risk including
   quasi-identifiers.
8. Encrypt at rest and in transit with managed, destructible keys per user/tenant where
   deletion or residency demands.
9. Map storage and transit regions, pin where required; map each processor/subprocessor
   and secure its DPA before transfer.
10. Automatically generate and retain access reviews, consent records, deletion proofs,
    DPIAs and breach timelines; retrieve within minutes.
