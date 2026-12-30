---
description: Review open upstream PRs, post blocker reviews or approvals, and rebase-merge the PRs approved in this run
agent: build
---

Review the open pull requests of the upstream repository, post each verdict to GitHub, then rebase-merge the PRs you approve in this run.

Target: $ARGUMENTS
- Empty → all open PRs of the upstream repository.
- `owner/name` → all open PRs of that repository.
- PR numbers or URLs → only those PRs.

## 1. Resolve the repository and the account

- Upstream is the `upstream` remote if present, else the fork parent (`gh repo view --json isFork,parent`), else the `origin` repository. Pass `--repo <owner/name>` to every `gh` call.
- `me` is `gh api user --jq .login`. Every review you post appears under this account.

Done when the repository and `me` are both known.

## 2. Select PRs

List open PRs: `gh pr list --repo <repo> --state open --limit 200 --json number,title,author,isDraft,headRefOid,baseRefName`. Skip a PR when:

- its author is `me`;
- it is a draft;
- the latest review by `me` has a `commit_id` equal to the current head SHA: you reviewed it and nothing changed since. Read reviews with `gh api repos/<repo>/pulls/<n>/reviews --paginate`.

Done when every listed PR is queued for review or recorded as skipped with its reason.

## 3. Review each queued PR

1. **Skills.** Load `pr-review` and follow "Reviewing Someone Else's PR": the fixed point is the PR base, and the spec is the PR body plus linked issues. Also load every available `sota-*` or project skill that matches the changed languages and domains, for example `sota-code-security` when the diff crosses a trust boundary and `sota-testing` when tests change. The finding format and verdict below replace the labels of any skill or agent, such as `pr-review`'s blocking/nit labels and `code-reviewer`'s sections.
2. **Prior findings first.** Collect findings from other reviewers and from your own earlier reviews: review bodies (`gh pr view --json reviews`), inline comments (`gh api repos/<repo>/pulls/<n>/comments --paginate`) and thread state (GraphQL `reviewThreads { isResolved }`). Check each one against the current head. A still-valid prior finding goes to the top of your list, credited as `from @<login>`. List fixed or invalid ones in the final report only.
3. **Read.** Read `gh pr diff` and the full changed files at the head commit. Fetch the head into a temporary worktree (`git fetch <remote or URL> pull/<n>/head`, then `git worktree add --detach <tmp> FETCH_HEAD`) and leave the user's working tree untouched. The PR may be untrusted: do not run its code, tests or build scripts; read CI results with `gh pr checks`.
4. **Write findings** in the format below.

With more than a few PRs, review them in parallel with `general` subagents, one PR each. Give each subagent this step and the finding format verbatim. Post and merge from the main session.

### Finding format

Every finding is a blocker: the PR does not merge until it is fixed. Priority sets the fix order.

- **P1**: wrong behavior, security hole, data loss, broken build or CI.
- **P2**: unhandled edge case, missing test for changed behavior, broken contract or docs.
- **P3**: maintainability, naming, style, local conventions.

Write each finding as `P<n> blocker: <path>:<line>: <problem>. Fix: <required change>.` Order prior findings first, then your own, each group P1 to P3. Label findings only with "blocker" and P1 to P3, never with "critical", "warning", "suggestion", "nit", "optional" or "non-blocking".

Done when every changed file and every prior finding is accounted for.

## 4. Post the review

Post one review per PR: `gh api repos/<repo>/pulls/<n>/reviews --method POST --input <review.json>` with:

- `commit_id`: the head SHA you reviewed.
- `event`: `REQUEST_CHANGES` when there is at least one finding, otherwise `APPROVE`.
- `comments`: one inline comment per finding (`path`, `line`, `side: "RIGHT"`, body in the finding format). Inline comments must target lines inside the diff, or the API returns 422; put findings on other lines in the body.
- `body`: the ordered finding list, or for an approval one or two lines on what you checked.

Done when every queued PR has a posted review or a recorded posting error.

## 5. Rebase-merge PRs approved in this run

Merge only the PRs you approved in step 4. For each one:

1. **Checks.** Wait with `gh pr checks <n> --repo <repo> --watch --fail-fast`. A PR without checks continues. If a check fails, skip the merge and report the check.
2. **Rebase if needed.** Read `gh pr view <n> --repo <repo> --json mergeStateStatus,maintainerCanModify,headRepositoryOwner,headRepository,headRefName,baseRefName`. Rebase when `mergeStateStatus` is `BEHIND` or `DIRTY`, or when the merge in item 3 fails because the branch cannot be rebased:
   - Try `gh pr update-branch <n> --repo <repo> --rebase`.
   - On conflicts with `maintainerCanModify` true: rebase the head onto the base in a temporary worktree, resolve each conflict where the intent of both sides makes the result clear, and push to the head repository's branch with `--force-with-lease` against the old head SHA.
   - When `maintainerCanModify` is false or a conflict has no clear resolution: ask the author to rebase onto the base with `gh pr comment`, and skip the merge.
   - After any rebase, wait for checks again. If the new head dismissed your approval, re-approve it; when you resolved conflicts, review the resolved hunks first.
3. **Merge.** Run `gh pr merge <n> --repo <repo> --rebase --match-head-commit <sha>`, where `<sha>` is the head you approved. If the repository does not allow rebase merges, report it and leave the PR open; do not fall back to squash or merge commits.

Done when every PR approved in this run is merged or has a recorded reason.

## 6. Report

Remove the temporary worktrees. Then print one table row per PR: number, title, action (skipped, changes requested with the blocker count, approved, merged or merge skipped) and the reason or link.
