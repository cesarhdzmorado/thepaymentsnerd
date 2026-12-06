# Editorial taste

This file records César's editorial judgement for story selection and ranking.
Rules must come from real comparisons, not generic writing advice. Each rule
stays provisional until it appears across several independent comparisons.

## Current ranking rules

1. **Prefer broad industry consequence over novelty.** A story is stronger when
   it changes what a large part of the payments ecosystem must prepare for.
2. **Prefer evidence of structural direction over isolated announcements.** A
   single event matters more when it reveals or advances a continuing trend.
3. **Weight the importance of the actor.** Geographic reach, an acquisition or
   a product claim does not make a story material when the company is peripheral
   and the event does not affect the wider industry.
4. **A consequential unresolved question can outrank a shipped product.** New
   law or immediate implementation is not required when the issue could reshape
   authorization, liability, risk or market structure across the industry.
5. **Treat cybersecurity as core payments infrastructure.** A major bank moving
   resources away from other technology work toward cyber is evidence about the
   industry's direction, not merely generic bank IT news. This is an editorial
   consideration, not an automatic inclusion rule: incident keywords, customer
   disruption or a stated exposure threshold do not by themselves guarantee a
   Top-5 place.
6. **Company size outside payments is not enough.** A well-known company still
   needs a clear payments link or wider payments consequence. A routine outage
   update from a large insurer does not qualify on name recognition alone.
7. **Reward concrete movement in a major trend.** A launched product can lead
   when it turns a structural theme such as agentic payments into a real payment
   action, control or workflow.
8. **Source authority adds editorial value.** Prioritize original reporting from
   the Financial Times and similarly authoritative outlets, especially when it
   reveals material information about a key industry player. Do not treat a thin
   company announcement and consequential independent reporting as equivalent.
9. **Repeat an event only for a material new fact.** A stronger source alone is
   not enough. The headline and summary must explicitly state the new fact and
   explain what changed since the earlier edition.
10. **Prefer broad, concrete infrastructure change.** A confirmed settlement or
    network migration that creates work across many institutions outranks an
    early-stage application, a limited pilot or a dispute whose outcome remains
    uncertain.
11. **Reward concrete action on an urgent structural threat.** A dated, scoped
    implementation from a major payments company can outrank a broader product
    launch when fresh external evidence makes the threat immediate. Stripe's
    post-quantum rollout is the reference case. Concreteness is a tie-breaker
    within similar breadth; it does not outrank a regulatory preparation signal
    that directly covers a wider set of financial institutions and suppliers.
12. **Regulatory authority can outrank product novelty.** Conditional approval
    matters when it moves a major player toward a new institutional category,
    even before operations begin. State the remaining conditions and do not
    describe conditional authority as a live business.
13. **A major trend plus a top actor can clear the inclusion threshold.** A
    concrete product from a category leader or important innovator is worthy of
    a lower Top-5 slot when it advances a current structural trend, even if it
    is not the day's broadest ecosystem story.
14. **Actor diversity is not an absolute quota.** Two stories from one company
    may appear when each independently clears the materiality threshold and they
    concern distinct structural themes. Do not keep a weaker story merely to
    avoid repeating a company name.
15. **Do not mistake standards reuse for material system change.** Reusing an
    existing QR-code, verification or messaging standard is an implementation
    detail unless it creates a new obligation, launches a live capability or has
    measured operational effects. A merely potential reduction in implementation
    work does not outrank concrete institutional or supervisory action.

## How to use this file

For each candidate set, judge five questions before ranking:

1. How much of the payments ecosystem could this affect?
2. Does it reveal or advance a structural trend?
3. Is the actor important to payments, not merely well known?
4. Is the source authoritative and independent?
5. Is the event genuinely new, or does it add a material new fact?
6. Does each selected story independently clear the materiality threshold, even
   after the strongest stories have already been chosen?

These are judgement prompts, not a mechanical point system. Record the reason
for the winning story and the weakest included story so future evaluations can
test both ranking and the inclusion threshold.

## Evidence

The human comparisons behind these rules are preserved in
`ai/evals/editorial_selection/evidence.md`. Machine-readable cases live in
`ai/evals/editorial_selection/cases.json`.

## Still unknown

- How to trade broad consequence against certainty and immediate operational
  impact.
- When a smaller company is important enough because it is an early signal.
- Whether regulatory proposals should outrank implemented products when their
  possible impact is similar.
- How much geographic relevance should affect a global payments publication.
- How much evidence is needed before a planned implementation should outrank a
  completed but less consequential product launch.
