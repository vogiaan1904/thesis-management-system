# xlsx Test Tracker — Template Specification

This document describes the structure of the xlsx tracker produced by
`generate_xlsx.py` from a markdown test plan. Follow this template if you ever
need to generate or migrate trackers by hand.

## Input contract

The input markdown must follow the system-testing skill's conventions:

- Every test case table starts with a pipe-delimited header row followed by a
  `|---|---|...` separator row.
- The closest preceding `## N. Section Title` heading is used as the **sheet
  name** for all tables under it (sanitized: numbering stripped, invalid
  characters replaced, truncated to 31 chars, de-duplicated).
- Standard test-case columns expected: `ID | Category | Test Case |
  Preconditions | Steps | Expected Result | Priority`.
- Full-flow tables with `Step | Actor | Action | Expected State Change |
  Verify` are also supported — the script preserves their original headers.
- Permission / business-rule tables with alternative headers (e.g. `ID | Rule
  | Test | Expected | Priority`) are also supported.

## Output workbook layout

### Sheet order

1. `Summary` (index 0, created last)
2. One sheet per `## N. Section Title` in document order

### Per-section sheet

**Columns (left to right):**

| Position | Column | Source |
|----------|--------|--------|
| 1..N     | Original markdown columns (verbatim header names) | markdown |
| N+1      | `Status`        | tracker — defaults to `NOT RUN` |
| N+2      | `Actual Result` | tracker — blank |
| N+3      | `Tester`        | tracker — blank |
| N+4      | `Date`          | tracker — blank |
| N+5      | `Notes`         | tracker — blank |

Use `--no-tracker` flag to omit the 5 tracker columns.

**Header row (row 1):**

- Fill: dark blue `#1F3864`, white bold font size 11
- Height: 28
- Wrap text, vertical-centered, thin gray borders

**Data rows (row 2+):**

- Vertical-top aligned, wrap text, thin gray borders
- Alt-row shading: even rows filled with `#F2F2F2`
- `Priority` cell fill by value:
  - `CRITICAL` → `#FFC7CE` (red)
  - `HIGH` → `#FFEB9C` (amber)
  - `MEDIUM` → `#DDEBF7` (blue)
  - `LOW` → `#E2EFDA` (green)
- `Status` cell: white default fill; conditional-format rules recolor per
  value:
  - `PASS` → `#C6EFCE` green
  - `FAIL` → `#FFC7CE` red
  - `BLOCKED` → `#FCE4D6` orange
  - `SKIP` → `#D9D9D9` gray
  - `NOT RUN` → white

**Sheet behavior:**

- Freeze panes at `A2` (header always visible)
- Autofilter on the full range `A1:{lastCol}{lastRow}`
- `Status` column has a list data validation: `NOT RUN,PASS,FAIL,BLOCKED,SKIP`
- Column widths tuned per known header name (see `width_map_defaults` in
  `generate_xlsx.py`); unknown columns default to 22

### Summary sheet

Fixed layout:

| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| Sheet | Total | CRITICAL | HIGH | MEDIUM | PASS | FAIL | NOT RUN |

- Row 1: title "Test Execution Summary" merged A1:H1, bold size 14
- Row 3: headers with the same dark-blue styling as section sheets
- Rows 4..4+N: one row per section sheet, values computed with `COUNTA` /
  `COUNTIF` against each sheet's `A2:Z{lastRow}` range
- Final row: `TOTAL` with `SUM` across the sheet rows, bold
- Freeze panes at `A4`

## Regeneration contract

- The script is idempotent: regenerating overwrites the output file entirely.
- No tracker entries survive a regeneration — warn the user first if a prior
  tracker may contain results.
- The markdown plan remains the single source of truth. Never edit the xlsx
  to add/remove test cases; edit the markdown and regenerate.

## Manual edits that are safe for testers

Testers may edit (inside the xlsx, during a test run):

- `Status` dropdown
- `Actual Result`, `Tester`, `Date`, `Notes` free-text columns

Testers should NOT edit:

- Original test case columns (`ID`, `Category`, `Test Case`, `Preconditions`,
  `Steps`, `Expected Result`, `Priority`) — these are canonical from the plan
- The `Summary` sheet — it is all formulas

## Example invocation

```bash
# 1. Assume plan already exists at testing/<feature>-test-plan.md
# 2. Generate tracker:
python3 .claude/skills/system-testing/generate_xlsx.py \
    testing/thesis-grading-council-test-plan.md \
    testing/thesis-grading-council-test-tracker.xlsx
# → writes tracker with 10 sheets, 116 rows, Summary tab

# 3. Omit tracker columns (read-only export):
python3 .claude/skills/system-testing/generate_xlsx.py \
    testing/foo-test-plan.md testing/foo.xlsx --no-tracker
```
