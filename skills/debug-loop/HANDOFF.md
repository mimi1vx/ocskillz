# Debugging handoff

Replace secrets with `<REDACTED>`. Mark unknowns explicitly.

```
## Bug
<one-line symptom>

## Status
<passed | failed | blocked | not run | partial>

## Root cause
<one-paragraph explanation>

## Reproduction
<the red-capable command, redacted; minimised scenario>

## Fix
<file:line> — <what changed and why>

## Test
<file:line> — <name of new test>

## Verified
- [ ] New test passes
- [ ] Full suite passes
- [ ] Original repro no longer fails
- [ ] Debug instrumentation and throwaway prototypes removed

## Attempts (if not passed)
<hypothesis → action → result, one line each; what remains untested and recommended next step>
```
