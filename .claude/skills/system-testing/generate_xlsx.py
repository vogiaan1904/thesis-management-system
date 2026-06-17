#!/usr/bin/env python3
"""
Generate an xlsx test tracker from a markdown test plan file.

Usage:
    python3 generate_xlsx.py <input_markdown> <output_xlsx>

The markdown file must follow the system-testing skill's test case table
convention (see SKILL.md). The script:
  - Parses every markdown table whose header starts with `ID |` or
    matches a Full Flow table (starts with `Step |`).
  - Creates one worksheet per section header (## heading), sanitized.
  - Appends tester-tracking columns: Status, Actual Result, Tester, Date, Notes.
  - Freezes the header row, applies filters, conditional formatting on Status,
    and color-codes Priority.
  - Adds a Summary sheet with totals per sheet/priority/status using formulas.

The output is a ready-to-use QA tracker.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.formatting.rule import CellIsRule
from openpyxl.worksheet.datavalidation import DataValidation

# --- Styling -----------------------------------------------------------------

HEADER_FILL = PatternFill(start_color="1F3864", end_color="1F3864", fill_type="solid")
HEADER_FONT = Font(bold=True, color="FFFFFF", size=11)
ALT_FILL = PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid")
THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

PRIORITY_FILLS = {
    "CRITICAL": PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid"),
    "HIGH":     PatternFill(start_color="FFEB9C", end_color="FFEB9C", fill_type="solid"),
    "MEDIUM":   PatternFill(start_color="DDEBF7", end_color="DDEBF7", fill_type="solid"),
    "LOW":      PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid"),
}

STATUS_FILLS = {
    "PASS":    PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid"),
    "FAIL":    PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid"),
    "BLOCKED": PatternFill(start_color="FCE4D6", end_color="FCE4D6", fill_type="solid"),
    "SKIP":    PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid"),
    "NOT RUN": PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid"),
}

STATUS_OPTIONS = ["NOT RUN", "PASS", "FAIL", "BLOCKED", "SKIP"]

TRACKER_COLS = ["Status", "Actual Result", "Tester", "Date", "Notes"]

# --- Markdown parser ---------------------------------------------------------

SECTION_RE = re.compile(r"^##\s+(.+?)\s*$")
ROW_SPLIT_RE = re.compile(r"\s*\|\s*")


def parse_markdown(md_text: str):
    """Return list of (section_name, header_cols, rows[list[list[str]]])."""
    sections = []
    current_section = "General"
    lines = md_text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        sec_match = SECTION_RE.match(line)
        if sec_match:
            current_section = sec_match.group(1).strip()
            i += 1
            continue

        # Detect a table header: a line starting/ending with `|` followed by a
        # separator row of `---` cells.
        if line.startswith("|") and i + 1 < len(lines) and re.match(r"^\|\s*:?-{2,}", lines[i + 1]):
            header_cells = [c.strip() for c in line.strip().strip("|").split("|")]
            i += 2  # skip header + separator
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                row_cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                # pad/truncate to header width
                if len(row_cells) < len(header_cells):
                    row_cells += [""] * (len(header_cells) - len(row_cells))
                elif len(row_cells) > len(header_cells):
                    row_cells = row_cells[: len(header_cells)]
                rows.append(row_cells)
                i += 1
            if rows:
                sections.append((current_section, header_cells, rows))
            continue
        i += 1
    return sections


# --- Workbook builder --------------------------------------------------------

INVALID_SHEET_CHARS = re.compile(r"[\\/*?:\[\]]")


def sanitize_sheet_name(name: str, existing: set[str]) -> str:
    # strip leading numbering like "1. " or "10. "
    name = re.sub(r"^\d+\.\s*", "", name)
    name = INVALID_SHEET_CHARS.sub("-", name).strip()
    if len(name) > 31:
        name = name[:31]
    base = name or "Sheet"
    candidate = base
    n = 2
    while candidate in existing:
        suffix = f" ({n})"
        candidate = (base[: 31 - len(suffix)] + suffix)
        n += 1
    existing.add(candidate)
    return candidate


def write_section_sheet(wb: Workbook, sheet_name: str, headers: list[str], rows: list[list[str]], add_tracker: bool):
    ws = wb.create_sheet(title=sheet_name)
    full_headers = headers + (TRACKER_COLS if add_tracker else [])

    # Header row
    for col_idx, h in enumerate(full_headers, start=1):
        cell = ws.cell(row=1, column=col_idx, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
        cell.border = BORDER
    ws.row_dimensions[1].height = 28

    # Locate column indices
    def find_col(label_substr: str) -> int | None:
        for idx, h in enumerate(full_headers, start=1):
            if label_substr.lower() == h.lower():
                return idx
        return None

    priority_col = find_col("Priority")
    status_col = find_col("Status") if add_tracker else None

    # Body rows
    for r_idx, row in enumerate(rows, start=2):
        combined = list(row) + (["NOT RUN", "", "", "", ""] if add_tracker else [])
        for c_idx, val in enumerate(combined, start=1):
            cell = ws.cell(row=r_idx, column=c_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            cell.border = BORDER
            if r_idx % 2 == 0:
                cell.fill = ALT_FILL
        # priority color
        if priority_col is not None:
            pr_val = (row[priority_col - 1] if priority_col - 1 < len(row) else "").upper().strip()
            if pr_val in PRIORITY_FILLS:
                ws.cell(row=r_idx, column=priority_col).fill = PRIORITY_FILLS[pr_val]
        if status_col is not None:
            ws.cell(row=r_idx, column=status_col).fill = STATUS_FILLS["NOT RUN"]

    last_row = len(rows) + 1
    last_col_letter = get_column_letter(len(full_headers))

    # Column widths — give narrative columns more space
    width_map_defaults = {
        "ID": 14, "Category": 14, "Test Case": 40, "Preconditions": 34,
        "Steps": 38, "Expected Result": 40, "Priority": 10, "Rule": 28,
        "Test": 36, "Expected": 36, "Role": 22, "Step": 6, "Actor": 16,
        "Action": 30, "Expected State Change": 40, "Verify": 28,
        "Status": 12, "Actual Result": 36, "Tester": 14, "Date": 12, "Notes": 30,
    }
    for col_idx, h in enumerate(full_headers, start=1):
        width = width_map_defaults.get(h, 22)
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    # Freeze header, add autofilter
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{last_col_letter}{last_row}"

    # Data validation for Status column
    if status_col is not None and last_row >= 2:
        dv = DataValidation(
            type="list",
            formula1='"' + ",".join(STATUS_OPTIONS) + '"',
            allow_blank=True,
            showDropDown=False,  # means "show dropdown" (openpyxl quirk)
        )
        dv.error = "Pick a valid status"
        dv.errorTitle = "Invalid status"
        col_letter = get_column_letter(status_col)
        dv.add(f"{col_letter}2:{col_letter}{last_row}")
        ws.add_data_validation(dv)

        # conditional formatting per status
        for status, fill in STATUS_FILLS.items():
            rule = CellIsRule(
                operator="equal",
                formula=[f'"{status}"'],
                stopIfTrue=False,
                fill=fill,
            )
            ws.conditional_formatting.add(f"{col_letter}2:{col_letter}{last_row}", rule)

    return ws, last_row


def add_summary_sheet(wb: Workbook, section_sheets: list[tuple[str, int]]):
    """section_sheets: list of (sheet_name, row_count)."""
    ws = wb.create_sheet(title="Summary", index=0)
    ws["A1"] = "Test Execution Summary"
    ws["A1"].font = Font(bold=True, size=14)
    ws.merge_cells("A1:H1")

    headers = ["Sheet", "Total", "CRITICAL", "HIGH", "MEDIUM", "PASS", "FAIL", "NOT RUN"]
    for c_idx, h in enumerate(headers, start=1):
        cell = ws.cell(row=3, column=c_idx, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="left", vertical="center")
        cell.border = BORDER

    row = 4
    for sheet_name, row_count in section_sheets:
        safe = f"'{sheet_name}'"
        data_range_priority = f"{safe}!G2:G{row_count}"  # Priority column — assume col G in standard template
        # Fallback: use a broader column match via SUMPRODUCT across A:Z for robustness
        ws.cell(row=row, column=1, value=sheet_name)
        ws.cell(row=row, column=2, value=f"=COUNTA({safe}!A2:A{row_count})")
        ws.cell(row=row, column=3, value=f'=COUNTIF({safe}!A2:Z{row_count},"CRITICAL")')
        ws.cell(row=row, column=4, value=f'=COUNTIF({safe}!A2:Z{row_count},"HIGH")')
        ws.cell(row=row, column=5, value=f'=COUNTIF({safe}!A2:Z{row_count},"MEDIUM")')
        ws.cell(row=row, column=6, value=f'=COUNTIF({safe}!A2:Z{row_count},"PASS")')
        ws.cell(row=row, column=7, value=f'=COUNTIF({safe}!A2:Z{row_count},"FAIL")')
        ws.cell(row=row, column=8, value=f'=COUNTIF({safe}!A2:Z{row_count},"NOT RUN")')
        for c in range(1, 9):
            ws.cell(row=row, column=c).border = BORDER
            ws.cell(row=row, column=c).alignment = Alignment(vertical="center")
        row += 1

    # totals row
    total_row = row
    ws.cell(row=total_row, column=1, value="TOTAL").font = Font(bold=True)
    for col in range(2, 9):
        col_letter = get_column_letter(col)
        ws.cell(row=total_row, column=col, value=f"=SUM({col_letter}4:{col_letter}{row - 1})").font = Font(bold=True)
        ws.cell(row=total_row, column=col).border = BORDER
    ws.cell(row=total_row, column=1).border = BORDER

    widths = [28, 10, 12, 10, 10, 10, 10, 12]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A4"


# --- Main --------------------------------------------------------------------


def build_workbook(sections, add_tracker: bool = True) -> Workbook:
    wb = Workbook()
    # Drop default sheet
    wb.remove(wb.active)

    used_names: set[str] = set()
    section_info: list[tuple[str, int]] = []

    for section_name, headers, rows in sections:
        name = sanitize_sheet_name(section_name, used_names)
        ws, last_row = write_section_sheet(wb, name, headers, rows, add_tracker)
        section_info.append((name, last_row))

    add_summary_sheet(wb, section_info)
    return wb


def main():
    ap = argparse.ArgumentParser(description="Generate xlsx test tracker from markdown test plan.")
    ap.add_argument("input", help="input markdown file")
    ap.add_argument("output", help="output xlsx path")
    ap.add_argument("--no-tracker", action="store_true", help="omit tester tracking columns")
    args = ap.parse_args()

    md_path = Path(args.input)
    if not md_path.exists():
        print(f"error: input not found: {md_path}", file=sys.stderr)
        sys.exit(1)

    sections = parse_markdown(md_path.read_text(encoding="utf-8"))
    if not sections:
        print("error: no test tables found in markdown", file=sys.stderr)
        sys.exit(1)

    wb = build_workbook(sections, add_tracker=not args.no_tracker)
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_path)
    total_rows = sum(rc - 1 for _, rc in [(s, len(r)) for s, _, r in sections for _ in [0]] if True)
    total = sum(len(r) for _, _, r in sections)
    print(f"wrote {out_path} — {len(sections)} sheet(s), {total} test case rows")


if __name__ == "__main__":
    main()
