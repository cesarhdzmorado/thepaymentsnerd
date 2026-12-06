# Editorial selection eval

This eval tests whether the daily selector follows César's actual editorial
judgement. It is built from direct comparisons, not generic newsletter advice.

## Layers

1. **Gate** — reject duplicates without a material update, stale events and
   stories without a meaningful payments link.
2. **Selection** — choose César's preferred lead from the surviving candidates.
3. **Reason** — use an independent model to check that the explanation follows
   the taste rules and supplied facts.

The three layers are reported separately. A good explanation cannot rescue a bad
choice, and a correct lead cannot hide a duplicate.

## Run

From the repository root:

```sh
python ai/scripts/editorial_selection_eval.py --strict
```

This requires `OPENAI_API_KEY`. The selector uses the configured writer model.
The judge uses the configured editor model. Override them independently:

```sh
TPN_WRITER_MODEL=gpt-6.1-sol \
TPN_WRITER_REASONING_EFFORT=medium \
TPN_EDITOR_MODEL=gpt-6.1-luna \
TPN_EDITOR_REASONING_EFFORT=none \
python ai/scripts/editorial_selection_eval.py --strict
```

Results are written as JSON and Markdown under `results/`. The manual GitHub
Actions workflow uploads both files as an artifact.

Test the grader without a model call:

```sh
python ai/scripts/editorial_selection_eval.py \
  --predictions ai/evals/editorial_selection/golden_predictions.json \
  --skip-judge \
  --strict
```

The golden predictions are a grader contract fixture, not a model baseline.

## Add a case

Add a case only after César makes a clear choice and gives a reason. Preserve:

- every candidate he compared;
- the acceptable lead or required exclusion;
- the taste rules supported by his reason;
- whether the case is a human judgment or a deterministic pipeline control.

When a later decision supersedes an earlier one, update the expected outcome and
record the new current rule in `docs/business-context/editorial-taste.md`.
