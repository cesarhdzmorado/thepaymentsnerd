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
TPN_EDITOR_MODEL=gpt-6-luna \
TPN_EDITOR_REASONING_EFFORT=none \
python ai/scripts/editorial_selection_eval.py --strict
```

Results are written as JSON and Markdown under `results/`.

## CI

Every pull request runs a free offline check in
`.github/workflows/editorial_eval_offline.yml`. It installs dependencies and
grades the committed golden predictions with `--predictions` and `--skip-judge`.
That job receives no `OPENAI_API_KEY` and no other paid secret.

The paid selector and judge live in `.github/workflows/editorial_selection_eval.yml`.
They run only when the `run-eval` label is added to a pull request, or when
someone starts **Editorial selection eval** from the Actions tab
(`workflow_dispatch`). That run uploads the JSON and Markdown reports as an
artifact. The workflow has no push trigger, so commits to `main` do not start it.

Test the grader without a model call:

```sh
python ai/scripts/editorial_selection_eval.py \
  --predictions ai/evals/editorial_selection/golden_predictions.json \
  --skip-judge \
  --strict
```

The golden predictions are a grader contract fixture, not a model baseline.

## Full-edition reconstruction

The pairwise eval catches specific judgement failures. The full-edition eval
tests the harder production task: select and order five stories from a real
15-story research pool.

```sh
python ai/scripts/full_edition_eval.py --strict
```

It reports four layers separately:

1. **Contract** — exactly five valid selections and every candidate classified.
2. **Roster** — the selected five match César's human-labelled edition.
3. **Order** — the publication order matches his slot-by-slot choices.
4. **Reason** — an independent model confirms that every inclusion is specific,
   grounded and consistent with the taste rules.

Test its deterministic grader without a model call:

```sh
python ai/scripts/full_edition_eval.py \
  --predictions ai/evals/editorial_selection/full_edition_golden_predictions.json \
  --skip-judge \
  --strict
```

## Add a case

Add a case only after César makes a clear choice and gives a reason. Preserve:

- every candidate he compared;
- the acceptable lead or required exclusion;
- the taste rules supported by his reason;
- whether the case is a human judgment or a deterministic pipeline control.

For a full-edition case, label the five slots directly. Do not infer the lower
slots from numerical scores or pairwise lead choices.

When a later decision supersedes an earlier one, update the expected outcome and
record the new current rule in `docs/business-context/editorial-taste.md`.
