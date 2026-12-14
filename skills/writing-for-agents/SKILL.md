---
name: writing-for-agents
description: Writing documents agents read. Use when creating or editing skills, commands, AGENTS.md, or any doc an agent loads by pointer.
license: MIT
metadata:
  source: mattpocock/skills@abeeaf95660ba9e8b7c753eb38f441ca707a8823
  adapted-for: opencode
---

# Writing for agents

## Local integration policy

Read the repository's own instructions first. This skill owns the *structure and load* of agent-facing documents. `sota-skill-security` owns provenance, the instruction trust boundary, and description caps and ranking (rules/03 §1). `ste-english` owns sentence-level style.

When writing a skill, read [SKILL-MECHANICS.md](SKILL-MECHANICS.md) for
frontmatter, commands versus skills, invocation splits and routers.

## Context pointers

A pointer (skill description or document link) tells the agent **what to load
and when**. Its wording decides whether the target is reached.

- Lead with a familiar term from real user requests. Give each distinct task
  branch one trigger. Remove synonyms and identity already in the body.
- If required material is missed, sharpen the pointer and test it before
  moving the material inline.
- Budget both **context load** (always-visible descriptions and instructions
  cost attention every turn) and **cognitive load** (humans must remember
  unlinked documents and commands). Spend the latter where human judgment matters.

## Information hierarchy

1. Put ordered actions and requirements common to every path inline.
2. Keep shared reference near its use. Group a concept's definition, rules and
   caveats together. A flat list works for peer rules.
3. Move branch-only material behind a conditional link at the decision point.
   If unique reference still buries steps, split by branch or sequence. Count
   the pointer and all files loaded on each path when judging the result.

## Steps and completion criteria

End each step with an observable, exhaustive test. “Account for every modified
model” sets a stronger completion bar than “produce a change list.” For flat
reference, specify which rules must be applied and how to account for each.

If the agent rushes to later steps, clarify the current stopping condition
first. Split by sequence only for observed rushing that a clearer criterion
cannot fix. Hiding later work requires a fresh context (handoff or subagent);
an inline call leaves earlier material visible. Check for rushing after merges.

## Leading words

Use familiar concepts to anchor both invocation and execution. Repeat a short
term consistently rather than restating its definition. For example, a **red**
loop demonstrably fails on the bug. Define coined terms before relying on them.
Prefer positive instructions (“write one-line comments”). Keep prohibitions for
hard guardrails and pair them with the desired action.

## Pruning

- Keep one authoritative home per meaning. Link to it instead of copying it.
- Leave cheap lookups to config, package scripts, the file tree and CLI help.
  Retain expensive discoveries, unwritten conventions, rationale and gotchas.
- Remove stale claims, unrelated exposition and instructions that do not change
  behavior. Test suspected no-ops with and without the instruction on the target
  model. Delete proven no-ops; strengthen weak cues that miss required behavior.
