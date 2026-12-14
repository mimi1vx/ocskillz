---
name: debug-loop
description: Systematic debugging methodology. Build a red-capable feedback loop first, then isolate → hypothesize → write a failing test → fix → verify. Use when chasing bugs, especially intermittent or hard-to-reproduce ones.
license: MIT
metadata:
  adapted-from: mattpocock/skills@abeeaf9 (diagnosing-bugs)
---

# Debug Loop

Use for unexplained failures, including flakes, environment differences and CI
or performance regressions. Fix trivial or already diagnosed issues directly.
Read project vocabulary (GLOSSARY.md, AGENTS.md or docs) before exploring.
Use `sota-testing` for test design and `karpathy-guidelines` for minimal changes.

## Redact

This skill has you show commands, outputs, and captured artifacts. **Redact every
secret first**: write `<REDACTED>` in its place. Build loops against environment
variables so the credential stays in the environment, not in what you show.
Captured artifacts carry auth headers: quote only the lines that carry the signal.
If the redacted output is not enough to diagnose the bug, say so and ask the user.

## Step 1 — Reproduce

Invest first in one command that fails on this bug. Collect the exact error,
full stack trace and language, dependency, OS and environment versions.

### Ways to build the loop, roughly in this order

1. **Failing test** at whatever seam reaches the bug: unit, integration, e2e.
2. **Curl / HTTP script** against a running dev server.
3. **CLI invocation** with a fixture input, diffing stdout against a known-good snapshot.
4. **Headless browser script** (Playwright / Puppeteer) that drives the UI and asserts on DOM, console, or network.
5. **Replay a captured trace.** Save a real request, payload, or event log to disk and replay it through the code path in isolation.
6. **Throwaway harness.** A minimal subset of the system (one service, mocked dependencies) that exercises the bug path with a single call.
7. **Property / fuzz loop.** For "sometimes wrong output", run 1000 random inputs and look for the failure mode.
8. **Bisection harness.** For a bug that appeared between two known states (commit, dataset, version), automate "boot at state X, check, repeat" so `git bisect run` can drive it.
9. **Differential loop.** Run the same input through old and new versions (or two configs) and diff the outputs.
10. **HITL script.** Last resort. If a human must click, drive them with [`scripts/hitl-loop.template.sh`](scripts/hitl-loop.template.sh) so the loop stays structured and the captured output comes back to you.

### Tighten the loop

Cache setup, skip unrelated initialization, assert the exact symptom, pin time,
seed randomness, isolate files and freeze the network.

For a non-deterministic bug, raise the reproduction rate instead of chasing a clean
repro: loop the trigger 100×, parallelise, add stress, narrow timing windows, inject
sleeps. A 50% flake is debuggable; keep raising a 1% one.

### Done when

Step 1 is done when you can name **one command** (script path, test invocation, curl)
that you have **already run at least once** (show the invocation and its redacted
output) and that is:

- [ ] **Red-capable**: it drives the real bug path and asserts the user's exact symptom, so it can go red on this bug and green once fixed. "Runs without erroring" does not qualify.
- [ ] **Deterministic**: same verdict every run (flaky bugs: a pinned, high reproduction rate).
- [ ] **Fast**: seconds, not minutes.
- [ ] **Agent-runnable**: you run it unattended; a human joins only through the HITL script.

No red-capable command, no hypothesis: if you catch yourself reading code to build a
theory before this command exists, stop.

If you cannot build a loop, **stop**. List what you tried, and ask the user for (a)
access to an environment that reproduces it, (b) a redacted captured artifact (HAR,
log dump, core dump, timestamped recording), or (c) permission to add temporary
production instrumentation. Do not "fix" what you cannot see fail.

## Step 2 — Isolate

Confirm the red output matches the user's exact symptom and record its rate.
Remove inputs, callers, configuration, data and steps one at a time. Rerun after
each cut until removing anything else turns the loop green. Binary-search data,
disable irrelevant branches and use `git bisect` for regressions (reset afterward).

## Step 3 — Hypothesize

**Show the user 3–5 ranked hypotheses before testing any.** Invite corrections
without waiting if they are away. For each, predict how changing one variable
would remove or worsen the symptom. Discard vague guesses; if none remain,
return to isolation.

### Instrument

Each probe maps to one prediction. Change one variable at a time.

1. **Debugger / REPL** if the environment supports it: one breakpoint beats ten logs.
2. **Targeted logs** at the boundaries that distinguish hypotheses, never "log everything and grep".

Tag every debug log with a unique prefix such as `[DEBUG-a4f2]` so cleanup is one
search. For performance regressions, logs are usually wrong: measure a baseline
(timing harness, profiler, query plan), then bisect. Measure first, fix second.

## Step 4 — Failing Test

Before fixing, turn the minimal repro into a regression test that fails only
because of this bug. Exercise the real call pattern (e.g. multiple callers for a
multi-caller failure). Flag a missing test seam as an architectural limitation.

Watch it fail. If you forced the red by mutating code or a fixture, diff against a
pristine copy to prove the mutation landed before you trust it.

If you can't write this test, you can't verify your fix. Either:
- The bug isn't isolated enough → step 2.
- The hypothesis is wrong → step 3.
- The system is untestable → that's a separate, bigger problem to flag.

## Step 5 — Fix

Make one minimal change at a time. Never silence the error or bundle refactors.
Revisit the hypothesis if the fix grows large.

## Step 6 — Verify

**Goal:** The new test passes AND the rest of the suite still passes.

- Run the new test. Green.
- Run the full suite. Green.
- Re-run the step 1 loop against the original, un-minimised scenario. No failure.
- If the bug was flaky, run the repro 50–100 times again and measure.
- Remove all `[DEBUG-...]` instrumentation (search for the prefix).
- Delete throwaway prototypes, or move them to a clearly marked debug location.

If anything is red, **revert and rethink**. Don't pile on more changes.

## When a Hypothesis Fails

Log hypothesis → action → result. Return to isolation or hypothesis testing;
change the hypothesis, input, code, environment or probe each time and explain
why. Prefer experiments that separate remaining explanations. Exhaust reasonable
options before stopping.

Stop and hand back to the user when a missing input, credential, environment,
or decision is needed; when the remaining options would grow the fix beyond the
bug; when several materially different attempts produce no new evidence; or
when the cost is out of proportion to the bug. Report the attempt log, what
remains untested, and your recommendation.

If you find a different bug along the way, record its repro and propose it as
separate work instead of folding it into this fix.

## Step 7 — Document

Keep the regression test. Note recurring defect classes at the fix site.
For commit messages use `git-commit` and include the symptom, confirmed
hypothesis, root cause and fix.

## Handoff

Only when handing off a completed or blocked investigation, use
[HANDOFF.md](HANDOFF.md) with redacted evidence and the attempt log.
