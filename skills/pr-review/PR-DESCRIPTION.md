# PR description

```markdown
## Summary

<smallest visual that makes the key point: pseudocode, call tree, file tree, diff sketch, or Mermaid>

## Evidence

- **Before:** <screenshot / output / failing test run>
  **After:** <screenshot / output / passing test run>
  (per claim: `command or procedure` → observed result: passed / failed / not run + reason)

## Breaking Changes
<none / list with migration notes>

## Merge Danger

**Door:** <one-way or two-way>

<optional: description>

**Blast Radius:** <one-word description>

<optional: potential ramifications of merge>

## Related
<issue links, design docs, prior PRs>

## Reviewer notes
<things you want the reviewer to look at carefully>
```

Use the project's vocabulary (GLOSSARY.md, AGENTS.md or docs). Skip preambles.

### Summary

Place the smallest useful visual beside the text it supports. Show only relevant
calls, files, props, states and boundaries. Combine views only as needed:

- Algorithm → pseudocode; runtime control → call tree.
- UI → component tree with state and module boundaries.
- Refactor or file responsibilities → shallow file tree.
- Interactions or data flow → Mermaid.
- Existing structure → diff sketch in the same shape.
- Mostly new code or omitted context obscures order/ownership → whole block.

### Evidence

Concrete proof the change works, as a before and after. Screenshots are best when the
change is visual and the environment allows. Execution evidence is next: test results
and console output; show the exact test that now fails-then-passes, in pseudocode.

### Merge Danger

A **two-way door** can be walked back; a **one-way door** cannot. A PR that is cheap
to roll back is lower risk; destructive actions and hard-to-reverse decisions are
one-way doors. **Blast radius** is the scope of impact: layout shift, consumer
breakage, mobile responsiveness, and so on. Consider all of it.
