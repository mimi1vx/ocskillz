---
name: sota-blood
description: >-
  Write, review, debug or verify applications in the Blood programming language.
  Use for .blood files, package.blood, workspace.blood, Blood store sync and
  Blood compiler diagnostics. Excludes medical data and charts in other languages.
license: MIT
metadata:
  source: anomalyco/blood@68d963823da4b480ad779a595f2712710f83326c
  adapted-for: opencode
---

# Blood applications

Read the project's instructions, `package.blood` and any `workspace.blood` first.
Keep its toolchain and verification commands. For changes to the compiler itself,
follow the [upstream compiler workflow](https://github.com/anomalyco/blood/blob/68d963823da4b480ad779a595f2712710f83326c/docs/compiler-workflow.md).

**Pre-alpha:** Blood promises no backward compatibility before 1.0. These examples
follow v0.0.19. Check `blood --version`, `blood --help` and `blood VERB -h` in
the project. Report discrepancies and follow the project's compiler. Blood's
crypto (including `std.crypto`, BLAKE3 and JWT) and TLS packages are unaudited.
Do not use them in production.

## Verify a change

1. **Identify the store.** Check `--db DIR` or `BLOOD_DB`; the default is
   `.blood/store`, falling back to `.blood/store-main`. On the default branch,
   verification commands automatically sync disk edits into the store. For a
   review that must preserve store state, use `blood --frozen check` or the
   equivalent `--frozen` invocation for each command. If disk and store differ,
   report the mismatch. A frozen run cannot validate unsynced edits.
2. **Iterate with `blood test`.** It checks selected tests and the code they
   reach. It can miss `main()` entirely. For example, `blood test main.blood`
   selects sibling `*_tests.blood` and one-hop callers and may widen the search.
   Inspect selection with `--list`, filter with `-k TEXT`, or widen with
   `--all-reaching`. Exit 2 means no tests matched. `--update` can edit sources.
3. **Finish once** with `blood check` for types and ownership, then `blood lint`.
   For a binary, also run `blood build` for the intended entry point. Report
   what ran, test scope, failures and any skipped checks. For a plan or static
   review, distinguish proposed commands from observed results.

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
  Use `xs.filter { x => x.ok }` for a closure and `retry() { ... }` for a
  zero-argument closure. Closures cannot be stored in locals or fields.

## Effects and failures

```blood
priv fn read_config(path: str) -> str needs { std.sys.Fs } fails { std.sys.IoError, std.Malformed } {
    std.sys.Fs.read_text(path)?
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
  `try { f()? } catch { E { .. } => v }`, or use `f() ?? fallback` when a
  default is valid. Check that fallbacks preserve meaningful errors.
- Use `defer` for structured exits and `errdefer` for failure cleanup. Traps
  skip both. Check that each path consumes every linear resource exactly once.

## Diagnose a failure

Use `blood --json check` for `ok` and sorted diagnostic strings. Fix the first
underlying fault before chasing `callee_facts` cascades. For ambiguous literals,
annotate one operand. For `service_wiring` or `missing_provider`, trace `needs`
to the root's `provide`. For `unhandled_failure`, handle the error or declare
it in `fails`. Use `dbg(expr)` locally; external dependencies forbid it.

Check signatures with `blood show --sig SYM` or `blood map --sig 'std.text.*'`.
Use `blood guide std`, `blood guide packages`, `blood guide effects` and
`blood guide testing` for the installed compiler's examples and options.
