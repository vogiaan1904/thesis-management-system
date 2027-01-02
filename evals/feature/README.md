# Evals for the `/feature` workflow

Run these after changing the `feature` skill, `ui-verifier`, or a `CLAUDE.md`, to see
whether the workflow still works. They test the workflow, not the app.

```bash
node evals/feature/run.mjs <case> --check   # is the case itself fair? no agent, about 1 minute
node evals/feature/run.mjs <case> --plan-only   # only up to the approval, 1-2 minutes; can run in parallel
node evals/feature/run.mjs <case>           # one full run with Claude, 10-15 minutes
```

A run needs Docker, Google Chrome, and installed dependencies, and spends real usage
(`--budget` caps each of its two sessions, `--model` picks the model). Nothing else may
use the browser-test ports meanwhile.

## What a run does

1. Copies the case's base commit to a temporary folder, without git history, remotes, or
   this folder, so the agent cannot find the answer or push anything.
2. Adds the workflow files from your working tree: the version being tested.
3. Runs the prompt until the workflow stops for approval, approves, and lets it finish.
4. Grades the outcome: hidden tests, existing tests, and whether the agent's own tests fail
   without its fix. It also checks the workflow's promises: stopping for approval, leaving
   approved criteria alone, and ending with `ui-verifier`'s approval.

Transcripts, logs, and the agent's patch go to `results/` (gitignored). Agents vary, so
compare several runs before and after a change, and read the transcript of a failure before
blaming the workflow: the case may be unfair.

## Adding a case

Use a real bug or feature, ideally one the workflow got wrong. Save the content of its pull
request, not an open branch:

- `case.json`: the commit before the fix, the prompt, and the approval message
- `hidden.spec.ts` and `hidden-test-plan.md`: tests of visible behavior that any correct
  solution passes, each with an ID
- `reference.patch`: a known good solution

Run `--check` before using it. Never weaken a case to make a run pass.
