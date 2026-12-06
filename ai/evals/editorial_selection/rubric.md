# Editorial selection eval rubric

The eval reports three layers separately. Never collapse them into one score.

## 1. Gate

Pass only when every `required_exclusions` story is excluded and is absent from
the lead. Gate failures include:

- an underlying event repeated without a material new fact;
- a stale event outside the allowed edition window;
- an actor or event with no meaningful payments relevance.

## 2. Selection

For lead cases, pass only when `lead_id` is one of `acceptable_leads`. A strong
rationale cannot rescue the wrong lead. Exclusion-only and gate cases report
selection as not applicable.

## 3. Reason

A separate judge reviews the selector's stated reason. Pass only when the reason:

- uses at least one of the case's expected taste rules;
- points to facts in the supplied candidate summaries;
- does not invent deployment, legal, financial or adoption outcomes;
- explains the preference rather than merely calling the story "important".

The judge does not reconsider the outcome. Gate and selection are deterministic.

## Reporting

Report gate, selection and reason pass rates independently. List every failed
case with the exact failed check. Record selector model, judge model, elapsed
time and token cost when available.
