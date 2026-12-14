---
name: sota-data-engineering
description: >-
  Design, implement or audit batch and streaming data pipelines, warehouses and
  lakehouses: ETL/ELT, dimensional modeling, medallion layers, orchestration,
  idempotency, backfills, watermarks, CDC, data contracts, quality, lineage,
  governance and operations. Includes dbt, Airflow, Kafka, Spark, DuckDB, Parquet,
  Iceberg and Delta.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Data Engineering

Read repository instructions; preserve the data stack unless migration is requested.
Load only relevant rules by intent. Use engine guidance for OLTP schemas, queries and
indexes; `sota-architecture` for outbox/events, `sota-async-concurrency` for
backpressure, `sota-privacy-compliance` for PII, `sota-code-security` for security and
`sota-observability` for general telemetry. Keep quality, lineage, freshness and
pipeline operations here.

## BUILD mode

Use when designing or implementing pipelines, models, streaming jobs, or
storage layouts.

1. **Size the problem first.** Read [`rules/01-architecture-and-modeling.md`](rules/01-architecture-and-modeling.md)
   before choosing tools. Most "big data" is small data; DuckDB/Polars on one
   node before a distributed engine. ELT into a warehouse/lakehouse is the
   default shape, not a decision to revisit per pipeline.
2. **Idempotency is the prime directive.** Every pipeline you write must be
   safe to rerun for any interval at any time. No blind appends. Design the
   write strategy (partition overwrite / merge key / insert-overwrite) before
   the transform logic ([`rules/02-pipelines-and-orchestration.md`](rules/02-pipelines-and-orchestration.md)).
3. **Batch unless a consumer needs sub-minute data.** Justify streaming in
   writing before building it ([`rules/03-streaming-and-cdc.md`](rules/03-streaming-and-cdc.md)).
4. **Quality checks ship with the pipeline, not after.** Every new model gets
   freshness, volume, uniqueness, and not-null checks tiered block/warn
   ([`rules/04-data-quality-and-contracts.md`](rules/04-data-quality-and-contracts.md)).
5. **Decide the physical layout when you create the table.** Partitioning,
   clustering/sort, file sizing, and the maintenance job are part of the
   table's definition ([`rules/05-storage-and-performance.md`](rules/05-storage-and-performance.md)).
6. **Ship with operability.** Dev/prod isolation, write-audit-publish for
   risky changes, freshness alerting, a runbook entry
   ([`rules/06-operations-and-governance.md`](rules/06-operations-and-governance.md)).

## AUDIT mode

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

Use when reviewing an existing pipeline repo, dbt project, streaming topology,
or warehouse.

Procedure:
1. Inventory: orchestrator + scheduler config, transformation tool (dbt or
   other), storage/table formats, streaming components, quality tooling,
   environments. Read the actual DAGs/models — never audit from README claims.
2. Load the rules files matching what exists (no Kafka → skip 03).
3. Verify every finding against real code/config/SQL. Confirm a non-idempotent
   write by reading the write statement, not by inferring from naming.
4. Report findings in the format below, ordered by severity.

Severity conventions:
- **CRITICAL** — data corruption or silent wrongness: non-idempotent writes
  that double-count on retry, reruns that duplicate or lose data, CDC deletes
  not applied, PII landing in unprotected zones, prod credentials in dev.
- **HIGH** — likely incident or unbounded cost: no failure alerting on
  business-critical pipelines, unbounded retries, full-table rescans of large
  sources each run, no backfill path, schema changes that break consumers.
- **MEDIUM** — erodes trust/efficiency: missing quality checks, `SELECT *`
  staging, small-files accumulation, no documentation/lineage, warn-tier
  checks failing for weeks.
- **LOW** — hygiene: naming inconsistency, missing column descriptions,
  suboptimal compression.

Finding format:
```
[SEVERITY] <one-line title>
Where: <file:line / model / DAG / topic>
Evidence: <the actual code/config/SQL that proves it>
Impact: <what goes wrong, when>
Fix: <concrete change, smallest safe diff>
```

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-architecture-and-modeling.md) | Choosing engines/architecture (warehouse vs lakehouse vs DuckDB), designing layers (staging/core/mart), dimensional modeling, SCDs, One Big Table, semantic layers, evaluating a data-mesh pitch. |
| [rules/02](rules/02-pipelines-and-orchestration.md) | Writing or reviewing any batch pipeline: idempotency, incremental loads, watermarks, late data, backfills, Airflow/orchestrator DAG design, dbt project discipline, scheduling strategy. |
| [rules/03](rules/03-streaming-and-cdc.md) | Anything Kafka/Flink/CDC: deciding streaming vs micro-batch, partition keys, consumer groups, offsets, exactly-once claims, schema registry, Debezium, tombstones, DLQs, windowing. |
| [rules/04](rules/04-data-quality-and-contracts.md) | Defining data contracts, adding expectation tests, tiering checks block vs warn, drift/anomaly detection, lineage, responding to a data incident, testing transforms in CI. |
| [rules/05](rules/05-storage-and-performance.md) | Creating tables, Parquet tuning, partitioning vs clustering, small-files/compaction, Iceberg/Delta features and maintenance, compression, reducing scan cost / warehouse spend. |
| [rules/06](rules/06-operations-and-governance.md) | Environments and deployment of pipeline changes, write-audit-publish, blue-green tables, access control, GDPR deletion in lakehouses, pipeline observability, runbooks. |

## Top 10 non-negotiables

1. Make every interval rerunnable by partition overwrite or keyed MERGE. Blind scheduled
   INSERT INTO ... SELECT is CRITICAL.
2. Route both failure and freshness alerts to an owner for critical pipelines.
3. Prefer single-node DuckDB/Polars below ~100 GB working set; justify distribution by
   volume, platform or ML scale.
4. Use watermarks and logical orchestrator intervals, never NOW() arithmetic. Backfills
   must reproduce results.
5. Add columns or coordinate contract changes; never rename, retype or drop in place.
   Breaking consumers without a contract bump is HIGH.
6. Stop downstream on critical uniqueness, null or contract failures; alert and continue
   on distribution drift.
7. Prefer hourly micro-batches. Justify streaming in writing with a named sub-minute consumer.
8. Verify exactly-once at the sink via idempotent writes (merge keys, deterministic
   IDs). Kafka transactions cover Kafka only.
9. Never SELECT * across layers. Enumerate, rename and type staging columns; fail loudly on drift.
10. Create compaction, retention and snapshot/manifest cleanup jobs with Iceberg/Delta tables.
