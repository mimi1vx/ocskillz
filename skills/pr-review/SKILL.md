---
name: pr-review
description: Pre-PR checklist and reviewer briefing. Summarizes diff scope, flags breaking changes, checks test coverage delta, and suggests changelog entries. Use before opening a pull request or when reviewing one.
license: MIT
metadata:
  adapted-from: mattpocock/skills@abeeaf9 (code-review, pr)
---

# PR Review

Use for opening, describing or reviewing a PR, including breaking-change audits.
Skip early idea drafts; use judgment on trivial changes. Load relevant `sota-*`
checklists for domain rules and `git-commit` for commit messages.

## Pre-PR Checklist

Before opening, in order:

1. **Scope.** Fetch the base and compare the merge-base diff stat and commit list
   (e.g. `origin/main...HEAD` for diff, `origin/main..HEAD` for log). Check size
   against intent, identify commits to split or squash, and separate unrelated work.
2. **Compatibility.** Check public signatures, renamed/deleted exports, schema and
   config migrations, defaults and caller-visible behavior. List each break with
   migration instructions under **Breaking Changes**.
3. **Coverage.** Compare test and behavior changes. Require a regression test for
   each fix and happy/error paths for new features. Explain coverage gaps in the PR.
4. **Release notes.** For user-visible changes in projects keeping them, add an
   entry now with `changelog-generator`.
5. **Local gates.** Run lint, types and tests. Report each as **passed**, **failed**,
   **blocked** or **not run**. For unrun local checks give the reason.
6. **Self-review.** Read the entire diff before submitting.

Only when drafting a PR description, use [PR-DESCRIPTION.md](PR-DESCRIPTION.md)
for the summary, evidence, migration notes, merge risk and reviewer briefing.

## Reviewing Someone Else's PR

Check documented standards and spec compliance independently against a fixed point.

### 1. Pin the fixed point

Use the ref the user gave (commit, branch, tag, `main`, `HEAD~5`); ask if none. Capture
`git diff <fixed-point>...HEAD` (three-dot: against the merge-base) and
`git log <fixed-point>..HEAD --oneline`. Confirm `git rev-parse <fixed-point>` resolves
and the diff is non-empty. A bad ref or empty diff fails here, before any subagent starts.

### 2. Find the spec

In order: issue references in commit messages (`#123`, `Closes #45`); a path the user
passed; a spec file under `docs/`, `specs/`, or a plan directory matching the branch or
feature. If none is found, ask. If the user says there is none, skip the Spec pass and
say so in the report.

### 3. Find the standards sources

Search the repo for every file that documents how code is written. `CODING_STANDARDS.md`,
`CONTRIBUTING.md`, and `AGENTS.md` go on the list when present.

On top of the repo's documents, the Standards axis carries a **smell baseline**: twelve
Fowler code smells (*Refactoring*, ch. 3) that apply even when a repo documents nothing.
Smells are always judgement calls ("possible Feature Envy"), never hard violations. A
documented repo standard overrides the baseline: where it endorses something a smell
would flag, suppress the smell. Skip anything tooling already enforces.

- **Mysterious Name**: a name that doesn't reveal what it does or holds. → rename it; no honest name means the design is murky.
- **Duplicated Code**: the same logic shape in more than one hunk or file. → extract and share it.
- **Feature Envy**: a method that reaches into another object's data more than its own. → move it onto the data it envies.
- **Data Clumps**: the same few fields or params travel together. → bundle them into one type.
- **Primitive Obsession**: a primitive or string standing in for a domain concept. → give the concept its own small type.
- **Repeated Switches**: the same `switch`/`if` cascade on one type recurs. → polymorphism, or one shared map.
- **Shotgun Surgery**: one logical change forces scattered edits across many files. → gather what changes together.
- **Divergent Change**: one module edited for several unrelated reasons. → split by reason to change.
- **Speculative Generality**: abstraction, parameters, or hooks for needs the spec doesn't have. → delete; inline back.
- **Message Chains**: long `a.b().c().d()` navigation. → hide the walk behind one method.
- **Middle Man**: a class or function that mostly delegates onward. → cut it; call the target directly.
- **Refused Bequest**: a subclass that ignores or overrides most of what it inherits. → composition instead.

### 4. Pre-read

Skim the description, the file tree of changes, and the tests (they
state the behaviour being claimed). If scope looks wrong or the PR needs splitting,
raise that first rather than spending time on line-level findings.

### 5. Run both passes

Run **Standards** and **Spec** as two parallel, read-only `explore` subagents, each with
a fresh context. If subagents are not available, run them as two separate passes.

- **Standards brief:** give the diff command, the commit list, the standards files from step 3, and the smell baseline pasted in full. Ask for: (a) each place the diff breaks a documented standard, citing file and rule; (b) any baseline smell, named, with the hunk quoted. Distinguish hard violations (documented standards) from judgement calls (smells). Under 400 words.
- **Spec brief:** give the diff command, the commit list, and the spec text or path. Ask for: (a) requirements missing or partial; (b) behaviour not asked for (scope creep); (c) requirements that look implemented but look wrong. Quote the spec line for each finding. Under 400 words.

### 6. Report

Present `## Standards` and `## Spec`, verbatim or lightly cleaned. Do not merge or
rerank across axes. End with the finding count per axis and the worst issue *within
each axis*; never pick one winner across them. Use the `code-reviewer` agent when a
systematic line-level review is also wanted.

## Review comments

Label each comment: **blocking** (must fix), **non-blocking** (recommended),
**nit** (style), **question** (clarification) or **praise** (specific good work).
Read before approving. Give one verdict; never block on preference. Discuss
pre-existing test debt separately.
