---
name: sota-blood
description: >-
  Write, review, debug or verify applications in the Blood programming language.
  Use for .blood files, package.blood, workspace.blood, Blood upgrades, store sync and
  Blood compiler diagnostics. Excludes medical data and charts in other languages.
license: MIT
metadata:
  source: anomalyco/blood@5e39bf1df33b6f948a10ad29dc8060682bf0233d
  adapted-for: opencode
---

# Blood applications

Read the project's instructions, `package.blood` and any `workspace.blood` first.
Keep its toolchain and verification commands. For changes to the compiler itself,
follow the [upstream compiler workflow](https://github.com/anomalyco/blood/blob/5e39bf1df33b6f948a10ad29dc8060682bf0233d/docs/compiler-workflow.md).

**Pre-alpha:** Blood promises no backward compatibility before 1.0. These examples
follow v0.0.26. Blood's crypto (including `std.crypto`, BLAKE3 and JWT) and TLS
packages are unaudited. Do not use them in production.

**Match the project's compiler.** Run `blood --version --json` in the project.
Use the `version` field for `$version` (e.g. `0.0.26`, without `v`). For
version-specific guidance, consult the bundled skill at
`$HOME/.blood/toolchains/v${version}/share/skill/SKILL.md`. Resolve its relative
links from that directory. If absent, use `blood guide list` and `blood VERB -h`.
If the version is unexpected, check the manifest's `toolchain` pin and any
`BLOOD_TOOLCHAIN` override.

## Verify a change

1. **Choose the review mode.** The store lives in the user cache unless set by
   `--db DIR` or `BLOOD_DB`. Verification syncs edits on the default branch.
   `--frozen` keeps dependencies locked and offline. `blood --frozen check`
   can still advance the store head. A passing targeted test alone does not
   guarantee that the head matches the whole checkout.
   To preserve both, use `blood --frozen --read-only-store check` and keep both
   flags on subsequent checks. If the store has no accepted head or differs
   from disk, report the refusal. Dropping `--read-only-store` allows writes.
2. **Iterate with `blood test`.** It checks selected tests and the code they
   reach. It can miss `main()` entirely. For example, `blood test main.blood`
   selects sibling `*_tests.blood` and one-hop callers and may widen the search.
   `--list` only plans selection. Filter with `-k TEXT`, widen deliberately with
   `--all-reaching`, or rerun failures with `--failed`. Check the executed and
   refused counts: both zero matches and a refused request can exit 2.
   `--update` can edit sources.
3. **Finish once** with `blood check` for types and ownership, then `blood lint`.
   For a binary, also run `blood build` for the intended entry point. Report
   what ran, test scope, failures and any skipped checks. For a plan or static
   review, distinguish proposed commands from observed results.

## Packages and upgrades

- Search with `blood pkg search NAME`. Declare direct dependencies in `deps`
  or `test_deps`. Preview `blood pkg add NAME --dry-run`. Review `Dep.caps`
  and transitive `Grant.via` paths before granting access. Omitted package
  `caps` allows all; `caps: []` still permits services supplied by callers.
  Check each workspace member. See `blood guide packages`.
- For a requested upgrade, record the old version and read `blood guide upgrading`,
  the target release's `UPGRADE.md` and `api-diff.txt`. With the target compiler
  (`BLOOD_TOOLCHAIN=X.Y.Z` if still pinned), run `blood pkg update` to refresh
  `package.lock` for `.Blood` dependencies. Preview the migration with
  `blood rewrite --to X.Y.Z --from A.B.C`. Review the diff before
  repeating with `--apply` on a clean tree. Check the resulting pin and any
  bridge release stop. Review dependencies, capabilities and enum variants
  manually, then run the full verification sequence.

## Syntax and ownership

- Mark visibility with `pub` or `priv`. Use `@derive(Copy)` for copyable types
  and `linear struct` for values that must be consumed. Use `//` or `///`
  comments, one statement per line and a final expression for the return value.
- `let i: u64 = 0` allows `i += 1`. Use `for i in 0..n` (exclusive), `1..=n`
  (inclusive) or `loop (i: u64 = 0) { ... continue(i + 1) }`.
- Parameters borrow by default. Pass `f(mut x)` for exclusive access and
  `f(move x)` to transfer ownership. Method calls infer `mut`. Keep the owner
  alive for every view. Inside `for x in mut xs`, access items through `x`.
- Use `.len()`. For vectors, `get_view(i)` borrows and `get_cloned(i)` copies
  into an `Option`; `get(i)` can fail with `NotFound`, and `[i]` can trap.
  String slices must end and start on UTF-8 boundaries. Use `std.SecureMap`
  for untrusted keys; ordinary `Map`, `Set` and `OrderedMap` are unseeded.
- Use `std.u64.MAX`, `x.to_u64()`, `"$name ${u.age + 1}"` and `s.push(t)`.
  `Vec`, `Map`, `Option` and `NotFound` resolve through the prelude. Let the
  compiler infer types in `[]` and `Map.new()` where possible.
- Match variants with `if x is .Some(v)` or `let .Some(v) = x else { return }`.
  Since 0.0.26, `{ CONST }` in a struct or variant pattern always binds a local.
  Write `{ CONST: CONST }` to match a constant or unit variant. Test a value
  that should miss the pattern: the shorthand can silently accept it.
- Pass capturing closures directly: `xs.filter { x => x.ok }` or `retry() { ... }`
  for zero arguments. Stored closures (`fn(T) -> R`) cannot capture. Parenthesize
  closure calls in `if`, `while`, `match` and `for` headers.

## Effects and failures

In a sibling `*_tests.blood` file, exercise the filesystem layer in memory:

```blood
priv fn read_config(path: str) -> str needs { std.sys.Fs } fails { std.sys.IoError, std.Malformed } {
    std.sys.Fs.read_text(path)?
}

test "reads config" {
    provide { std.sys.MemFs } {
        std.sys.write_text("config", "ok")?
        assert read_config("config")? == "ok"
    }
}
```

- Declare services in `needs` and errors in `fails`, after the return type.
  Supply layers at the root: `provide { std.sys.Host } { ... }` in an app,
  `provide { std.sys.MemFs } { ... }` in a filesystem test. Tests infer failures.
  A layer cannot capture a `mut` borrow.
- `pub fn main() -> u8` returns an exit status. `std.os.args()[0]` is the first
  user argument; check the length first. Use `std.sys.Stdio.write_out(s)?`
  under `Host`. `std.os.Libc` requires separate wiring.
- Propagate with `?`, handle specific failures with
  `f() catch { E { .. } => v, _ => ? }` to propagate other failures, or use
  `f() ?? fallback` when a default is valid for every failure.
- Use `defer` for structured exits and `errdefer` for failure cleanup. Traps
  skip both. Check that each path consumes every linear resource exactly once.

## Diagnose a failure

Use `blood --json check` for `ok` and `diagnostics`. On refusal, inspect
`error` and `message` before debugging the source. Fix the first
underlying fault before chasing `callee_facts` cascades. For ambiguous literals,
annotate one operand. For `service_wiring` or `missing_provider`, trace `needs`
to the root's `provide`. For `unhandled_failure`, handle the error or declare
it in `fails`. Use `dbg(expr)` in dev builds; release builds silence it and
external dependencies forbid it. See `blood guide traps` for other refusals.

Check signatures with `blood show --sig SYM` or `blood map --sig 'std.text.*'`.
Use `blood guide list` to find the installed compiler's examples by topic.
