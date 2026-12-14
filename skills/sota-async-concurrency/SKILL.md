---
name: sota-async-concurrency
description: >-
  Write or audit async and concurrent code across runtimes (asyncio, JS promises, JVM
  threads, Go goroutines, Rust tokio). Use for async/await, tasks, channels, queues,
  locks, semaphores, races, deadlocks, leaks, event-loop blocking, cancellation,
  timeouts and backpressure. For profiling or optimization use deep-performance-audit.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Async & Concurrency

## Local integration policy

Read repository instructions first. This skill owns cross-language concurrency
design, correctness, the bug catalog, and audit severity. Language skills
(`sota-python`, `sota-rust`, `sota-golang`, `sota-swift`, `sota-typescript`,
`sota-perl`, `sota-haskell`)
own runtime APIs and runner syntax. `deep-performance-audit` owns
latency/throughput methodology. `debug-loop` owns reproduce/fix sequence.

Choose BUILD or AUDIT explicitly. Account for runtime semantics; audit by inspection
even without reproduction.

## BUILD mode

When writing new concurrent code:

1. **Classify the workload first.** I/O-bound → async/event loop. CPU-bound →
   threads (if runtime has real parallelism) or processes. Mixed → async
   front-end + bounded worker pool. Read [`rules/01`](rules/01-models-and-structure.md) before choosing; on an event
   loop, keep blocking and CPU work off it ([`rules/04`](rules/04-event-loop-hygiene.md)).
2. **Structured concurrency is the default.** Every task lives inside a scope
   (TaskGroup / nursery / errgroup / JoinSet) that joins or cancels it.
   Spawning a task with no owner is a design smell requiring written
   justification.
3. **Bound everything.** Every queue, channel, connection pool, in-flight
   request set, and spawn loop gets an explicit capacity. Unbounded = OOM with
   a delay timer.
4. **Every await gets a timeout policy** — a number, or a documented reason
   why it inherits one from an enclosing scope ([`rules/05`](rules/05-cancellation-timeouts-shutdown.md)).
5. **Cancellation is a feature you build, not an exception you ignore.**
   Propagate context/AbortSignal/CancelledError; clean up in finally blocks;
   design shutdown order (stop intake → drain → deadline → force) ([`rules/05`](rules/05-cancellation-timeouts-shutdown.md)).
6. **Shared mutable state needs an owner.** Prefer message passing or
   single-owner tasks; if you must lock, define lock ordering and never hold a
   lock across an await. Races vs race conditions, atomicity and TOCTOU: [`rules/02`](rules/02-correctness.md);
   choosing the primitive: [`rules/03`](rules/03-primitives.md). Ambient per-request context
   (tenant, user) is reset when the request ends, or a reused worker serves the next request
   with it: [`rules/07`](rules/07-audit-bug-catalog.md) §3.
7. Re-read the relevant audit checklists against your own
   diff before declaring done.

## AUDIT mode

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

When auditing existing code, you find races, deadlocks, and leaks by reading —
grep is your debugger. Workflow:

1. **Map the concurrency topology.** What spawns tasks/threads? What shares
   state? What are the queues and their bounds? Draw the lock set and the
   channel graph mentally before judging any line.
2. **Sweep with targeted greps**, then read each hit in context:
   - Fire-and-forget: `create_task(` / `ensure_future(` without a stored
     handle; bare `go func(`; `.then(` with no `.catch(`; floating promises;
     `tokio::spawn` whose JoinHandle is dropped.
   - Missing await: async calls whose return value is discarded.
   - Blocking in async: `time.sleep`, `requests.`, `open(` , sync DB drivers,
     `fs.readFileSync`, `bcrypt.hashSync`, `std::thread::sleep` inside async fns.
   - Lock across await: `async with lock:` / `mutex.lock()` bodies containing
     `await` / `.await`.
   - Unbounded: `Queue()` with no maxsize, `make(chan T)` fed by fast
     producers, `unbounded_channel`, spawn-in-loop with no semaphore.
   - Check-then-act: `if x in d:` … `d[x]`, exists-then-create, read-modify-write
     on shared counters without atomics/locks.
3. **For each suspect, prove the interleaving.** State the two (or more)
   execution orders and which one breaks. A finding without an interleaving is
   a style note, not a concurrency bug.
4. Read [`rules/07`](rules/07-audit-bug-catalog.md) for the full bug catalog with signatures.

### Severity conventions

| Severity | Criteria | Examples |
|---|---|---|
| CRITICAL | Data corruption, deadlock, or unbounded resource growth reachable under normal load | Lost-update race on money/state; lock-ordering deadlock on hot path; unbounded queue fed by network input |
| HIGH | Hang, leak, or wrong result under plausible (load/error/timeout) conditions | Fire-and-forget swallowing exceptions; no timeout on external call; lock held across await; blocking call on event loop |
| MEDIUM | Degraded behavior, starvation, or fragility under contention | Writer starvation on RwLock; missing jitter on retries; thundering herd on cache expiry; spurious-wakeup-unsafe condvar wait |
| LOW | Latent hazard or convention violation with no current trigger | Orphanable task that today happens to finish first; missing cancellation propagation in a path that is never cancelled yet |

Escalate one level when the affected state is money, auth, or durability.

### Finding format

```
[SEVERITY] file:line — short title
Race window / failure mode: the exact interleaving or condition (T1 does X,
  T2 does Y between X and Z → consequence).
Trigger likelihood: what load/error pattern makes it fire.
Fix: concrete minimal change (primitive, bound, timeout value, scope).
```

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-models-and-structure.md) | Choosing event loop vs threads vs processes vs actors; CPU/I-O decision tree; structured concurrency, task groups, no orphaned tasks |
| [rules/02](rules/02-correctness.md) | Reasoning about data races vs race conditions, atomicity, memory ordering/visibility, TOCTOU, deadlock prevention, livelock, starvation, idempotency under retries |
| [rules/03](rules/03-primitives.md) | Picking or reviewing mutexes, RwLocks, semaphores, condition variables, channels (bounded vs unbounded), select/race, once/lazy init |
| [rules/04](rules/04-event-loop-hygiene.md) | Anything runs on an event loop: blocking calls, CPU work, offloading to pools, long-task chunking, microtask vs macrotask |
| [rules/05](rules/05-cancellation-timeouts-shutdown.md) | Timeout policy, propagating cancellation (context/AbortSignal/CancelledError), cleanup on cancel, graceful shutdown sequencing, retry interplay (cancellable backoff) |
| [rules/06](rules/06-backpressure-flow-control.md) | Queues between components, producer/consumer rate mismatch, load shedding, token buckets, pull-based streaming |
| [rules/07](rules/07-audit-bug-catalog.md) | AUDIT mode: the signature, severity, and fix for every common async bug — fire-and-forget, missing await, lock-across-await, retry storms, thundering herd, unbounded spawns, ambient per-request context (tenant, user) not reset |

## Per-language detail

This skill holds the cross-runtime model. Each language skill carries its runtime's half — its primitives, its executor, its leak and deadlock shapes — in one file. Read it beside this one whenever the code is in that language:

| Language | File |
|---|---|
| Python | [`sota-python` rules/04](../sota-python/rules/04-async.md) |
| Go | [`sota-golang` rules/03](../sota-golang/rules/03-concurrency.md) |
| Rust | [`sota-rust` rules/04](../sota-rust/rules/04-async-tokio.md) |
| JavaScript / TypeScript | `sota-typescript` (promises and cancellation) |
| Swift | [`sota-swift` rules/03](../sota-swift/rules/03-concurrency.md) |

## Top 10 non-negotiables

1. Own and join or cancel each task on scope exit. Fire-and-forget needs an error
   handler and written reason.
2. Bound queues/channels and specify block, drop or shed on full.
3. Offload synchronous I/O, crypto and CPU loops from event loops to workers.
4. Never hold blocking locks across awaits. If exclusivity must span await, accept
   serialization with an async-aware mutex
   ([sota-rust rules/04](../sota-rust/rules/04-async-tokio.md)).
5. Set external deadlines; inherit internal scope deadlines. Decide infinite waits explicitly.
6. Make shared checks and actions atomic via a lock, atomic primitive or DB constraint/UPSERT.
7. Acquire locks in global order; never call unknown code under lock.
8. Clean up on cancellation, rethrow CancelledError and propagate context/AbortSignal
   through blocking chains.
9. Budget retries with exponential backoff and full jitter. Retry only idempotent or
   deduplicated work.
10. Loop condition waits on predicates. Stop intake → deadline-bounded drain → cancel
    stragglers → release resources.
