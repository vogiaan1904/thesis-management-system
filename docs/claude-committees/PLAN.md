# Plan: committee generator fix + Claude integration

Written 2027-01-02. Nothing below is implemented yet. Three separate PRs, each on
its own branch from `dev`, in this order.

## Decisions

Confirmed by the user:
- Claude improves WHO sits on each committee. No dates, rooms or availability
  (the schema has none).
- Sending thesis titles to Claude is allowed.
- Saving must be blocked when a thesis's reviewer is not on its committee.
- Build as separate PRs.

Recommended, NOT yet confirmed. Ask before coding:
- The problem the user half-remembered is cross-review circles (below).
- Remove the cross-link merge bonus, rather than penalise cross-review.
- Replace Gemini entirely, rather than keep it as a fallback.
- Spend about $0.50 of API credit on the Opus vs Haiku check (PR 2).

## Findings

All in `server/src/modules/defense-councils/defense-councils.service.ts`.
Line numbers are from 2027-01-02.

1. **Cross-review circles.** Lecturer A reviews B's students and B reviews A's, and
   both land in one committee. `clusterThesesByReviewer` (l.1599) adds +2 per
   reviewer/supervisor cross-link (l.1669, l.1672), so a mutual pair gets it twice.
2. **Needless generation failures.** The affinity merge (l.1720) never checks that a
   chair assignment stays feasible. The later consolidation pass does
   (`chairFeasible`, l.1754).
3. **Save does not enforce the reviewer rule.** `bulkCreate` (l.1162) checks roles,
   duplicates and thesis status, but not that each reviewer is a member. The draft
   screen lets an admin move a thesis away from its reviewer.
4. **Topic gap.** Matching uses domain tags only, never the title. Committees stay
   near 3 members although up to 5 are allowed.

Simulation: 100 periods per size, synthetic theses, 10 uncapped chair candidates,
max 8 theses, max 5 members. Indicative only. Failed runs are excluded from averages.

| Variant (40 / 80 theses) | Failed runs | Committees with cross-review | Supervisor seated |
|---|---|---|---|
| Today | 35 / 0 | 49% / 29% | 52% / 44% |
| Chair check only | 0 / 0 | 49% / 29% | 52% / 44% |
| Chair check + bonus removed (recommended) | 0 / 0 | 23% / 9% | 27% / 39% |
| Chair check + cross-review penalised (-4) | 0 / 0 | 1% / 0% | 5% / 33% |

Theses where no member other than the supervisor or reviewer has the exact topic:
29% / 43% today.

Trade-off: the rules also say supervisors SHOULD be seated. The "real-world
scenario" test in `defense-councils-generate.service.spec.ts` comes from a
department example that groups two lecturers who review each other. It must still pass.

Rerun: `cd server && node ../docs/claude-committees/simulate-committees.js`

## PR 1: generator fix (use `/feature`)

- Gate affinity merges on global chair feasibility, reusing `chairFeasible`.
- Remove the +2 cross-link bonus.
- Return cross-review pairs per draft committee and warn about them on the draft
  screen (`client/src/components/admin/DraftReviewPanel.tsx`, `DraftCommitteeCard.tsx`).
  Recompute the warning when the admin edits the draft. It does not block saving.
- Move the hard-rule checks into one shared function, used by generation and
  `bulkCreate`, and reused by PR 3: reviewer seated, chair supervises no thesis in
  the committee, 3 to 5 members, one chair, one secretary, no duplicates.
- On save, block only a missing reviewer beyond what is checked today. Ask before
  making the chair-supervisor rule block saves too. Show the reason in the UI.
- Ask whether the manual paths (`create`, `assignTheses`, `replaceMember`) should
  enforce the reviewer rule. They were not discussed.
- Docs: `DOCUMENT.md`, `server/API_DOC.md`, and under
  `.claude/skills/business-analysis/references/`: `business.md`,
  `grading-defense.md`, `committee_constraints.md`. The last is outdated (C16-C18,
  and supervisors filling up to the ceiling).
- Proof: unit tests for each rule, simulation before/after, `/feature` browser evidence.

## PR 2: Claude for domain classification (no `/feature`, backend only)

Read the `claude-api` skill first and check SDK names against it.

- `server/src/modules/ai/ai.service.ts`: replace the Gemini `fetch` with
  `@anthropic-ai/sdk` and one structured-output method that PR 3 also uses.
  60s timeout, SDK retries, low effort, no `temperature` (rejected by current models).
  Check `stop_reason` before reading output. Return "refused" separately from "failed".
- `ai-domain-classifier.service.ts`: rules and groups (with descriptions, in a fixed
  order) in a cached system prompt; only the domain name in the user message. Limit
  output to existing group names, map names to IDs, and still validate.
  - Refused: clear the flag and send the existing "no matching groups" notification.
  - Temporary failure: keep the flag and retry on the next cron run.
- Zod is not installed. Prefer the SDK's JSON-schema helper; it does not validate
  replies, so keep our own validation.
- Config: replace `GEMINI_*` with `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` in
  `config.service.ts`, `server/.env.example` (the user already added an empty
  `ANTHROPIC_API_KEY=`, uncommitted), `server/test/support/env.ts`,
  `infra/compose.yml`, `infra/ansible/templates/env.j2`,
  `infra/ansible/group_vars/staging/vars.yml` and `vault.yml.example`, `README.md`,
  and the `backend-dev` skill. With no key, classification is skipped.
- Model: default `claude-opus-5-6` (est. $0.02 per domain, requires 30-day data
  retention). Use `claude-haiku-5-5` (est. under $0.001) if it matches Opus.
- Tests: update the classifier spec; add an `AiService` spec covering success,
  refusal, cut-off output and API errors.
- Live check: hide about 20 seeded domains from the group list, classify them with
  both models, and compare with their known groups in `reference-data.ts`.
- User must put the real key in `server/.env`, and in the Ansible vault before deploy.

## PR 3: Claude committee suggestions (use `/feature`)

Claude suggests, code checks, the admin decides. Claude never builds the draft.

- "Suggest improvements" button on the draft screen. Runs only on click. If Claude
  is unavailable or has no key, the screen works as before.
- Input: current draft, thesis titles and domains, instructor domains and workload,
  using codes (`T1`, `I1`). No names, emails, student IDs or grades.
- Output: a short list, each with a one-sentence reason. Allowed changes only:
  1. add a topic expert to an empty seat (up to the configured maximum)
  2. replace a member who is neither a reviewer nor the chair
  3. move a thesis to another committee
- The server simulates each change with PR 1's shared rules plus the
  theses-per-committee limit. It drops changes that break a rule or create a new
  cross-review pair.
- The admin accepts or ignores each one. Recheck the rest after every accept.
  Nothing is saved automatically.
- Treat titles as untrusted text: accept only known codes and show reasons as plain text.
- Saved drafts do not store chair candidates, so never suggest chair changes.
- Check client and proxy timeouts against real response times.
- Browser tests must use a stubbed Claude response, never the real API.
- Estimated $0.10 to $0.20 per click on Opus 5.6. No migration expected.

## Starting a fresh session

    Read docs/claude-committees/PLAN.md. Confirm the open decisions with me, then
    start PR 1 with /feature on a new branch from dev.

Docker must be running for the browser tests.
