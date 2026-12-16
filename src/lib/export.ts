// Lightweight CSV / Excel helpers. The Excel library loads only when used.
import { SUBJECTS } from "../constants";
import { compareStudentsByRoster } from "./student-order";
import type { ExamPeriod, Score, ScoreValue, Student } from "../types";

export type Cell = string | number;

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TEMPLATE_SUBJECTS = [
  { id: "eng", label: "English" },
  { id: "math", label: "Maths" },
  { id: "sci", label: "Science" },
  { id: "soc", label: "Social" },
  { id: "rme", label: "R.M.E" },
  { id: "ghl", label: "Twi" },
  { id: "ctech", label: "C.Tech" },
  { id: "french", label: "French" },
  { id: "comp", label: "Comp" },
  { id: "cad", label: "C.Art" },
] as const;

function csvEscape(v: Cell) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export function downloadCsv(filename: string, rows: Cell[][]) {
  triggerDownload(new Blob(["\ufeff" + rows.map((r) => r.map(csvEscape).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }), filename);
}

function bestTwoElectiveScores(scores: Map<string, ScoreValue>): [Cell, Cell] {
  const scored = SUBJECTS
    .filter((subject) => !subject.core)
    .map((subject, index) => {
      const value = scores.get(subject.id);
      return { index, value: value === "absent" ? 0 : value };
    })
    .filter((score): score is { index: number; value: number } => typeof score.value === "number")
    .sort((a, b) => b.value - a.value || a.index - b.index);
  return [scored[0]?.value ?? "", scored[1]?.value ?? ""];
}

export function buildMonthlyScoreRows(
  students: Student[],
  scores: Score[],
  period: ExamPeriod,
  schoolName: string,
): Cell[][] {
  const [yearText = "", monthText = ""] = period.month.split("-");
  const year = /^\d{4}$/.test(yearText) ? Number(yearText) : "";
  const monthNumber = /^\d{2}$/.test(monthText) ? Number(monthText) : 0;
  const monthName = MONTH_NAMES[monthNumber - 1] ?? "";
  const scoresByStudent = new Map<string, Map<string, ScoreValue>>();
  for (const score of scores) {
    let subjectScores = scoresByStudent.get(score.studentId);
    if (!subjectScores) {
      subjectScores = new Map();
      scoresByStudent.set(score.studentId, subjectScores);
    }
    subjectScores.set(score.subjectId, score.value);
  }

  return [
    [schoolName],
    ["RECORDS ON SPECIAL MONTHLY /  MOCK EXAMINATION "],
    [],
    ["NO.", "EXAMINATION DATE", "YEAR", "MONTH", "STUDENT'S NAME", "SUBJECTS"],
    ["", "", "", "", "", ...TEMPLATE_SUBJECTS.map((subject) => subject.label), "BEST TWO", ""],
    ...[...students].sort(compareStudentsByRoster).map((student, index) => {
      const subjectScores = scoresByStudent.get(student.id) ?? new Map<string, ScoreValue>();
      const subjectValues = TEMPLATE_SUBJECTS.map(({ id }) => {
        const value = subjectScores.get(id);
        return value === "absent" ? "ABS" : value ?? "";
      });
      return [
        index + 1,
        "",
        year,
        monthName,
        student.fullName,
        ...subjectValues,
        ...bestTwoElectiveScores(subjectScores),
      ];
    }),
  ];
}

function classSheetName(className: string, used: Set<string>) {
  const suffix = /END OF MONTH$/i.test(className.trim()) ? "" : " END OF MONTH";
  const normalized = `${className.trim()}${suffix}`.toUpperCase().replace(/[\[\]:*?/\\]/g, "-");
  const base = (normalized || "CLASS END OF MONTH").slice(0, 31);
  let name = base;
  for (let index = 2; used.has(name.toLowerCase()); index++) {
    const duplicateSuffix = ` (${index})`;
    name = `${base.slice(0, 31 - duplicateSuffix.length)}${duplicateSuffix}`;
  }
  used.add(name.toLowerCase());
  return name;
}

export async function buildClassScoresWorkbook(
  schoolName: string,
  period: ExamPeriod,
  classes: { name: string; students: Student[]; scores: Score[] }[],
): Promise<import("xlsx").WorkBook> {
  if (!classes.length) throw new Error("There are no classes to export.");
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 16 } },
    { s: { r: 1, c: 0 }, e: { r: 2, c: 16 } },
    { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
    { s: { r: 3, c: 1 }, e: { r: 4, c: 1 } },
    { s: { r: 3, c: 2 }, e: { r: 4, c: 2 } },
    { s: { r: 3, c: 3 }, e: { r: 4, c: 3 } },
    { s: { r: 3, c: 4 }, e: { r: 4, c: 4 } },
    { s: { r: 3, c: 5 }, e: { r: 3, c: 16 } },
    { s: { r: 4, c: 15 }, e: { r: 4, c: 16 } },
  ];
  const cols = [8, 18, 10.14, 14, 29, 10.14, 10.14, 10.14, 10.14, 10.14, 10.14, 10.14, 10.14, 10.14, 7, 10.14, 11]
    .map((wch) => ({ wch }));
  for (const classData of classes) {
    const sheet = XLSX.utils.aoa_to_sheet(buildMonthlyScoreRows(classData.students, classData.scores, period, schoolName));
    sheet["!merges"] = merges;
    sheet["!cols"] = cols;
    sheet["!rows"] = [{ hpt: 27 }, { hpt: 27 }, { hpt: 14 }, { hpt: 27 }, { hpt: 33 }];
    sheet["!margins"] = { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 };
    XLSX.utils.book_append_sheet(wb, sheet, classSheetName(classData.name, usedNames));
  }
  return wb;
}

export async function downloadClassScoresXlsx(
  filename: string,
  schoolName: string,
  period: ExamPeriod,
  classes: { name: string; students: Student[]; scores: Score[] }[],
) {
  const XLSX = await import("xlsx");
  const wb = await buildClassScoresWorkbook(schoolName, period, classes);
  XLSX.writeFile(wb, filename);
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Reads a CSV or Excel file into header-keyed rows (keys lower-cased). */
export async function readSpreadsheet(file: File): Promise<Record<string, string>[]> {
  let grid: string[][];
  if (/\.csv$/i.test(file.name)) grid = parseCsv((await file.text()).replace(/^\ufeff/, ""));
  else {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer());
    const first = wb.SheetNames[0];
    const ws = first ? wb.Sheets[first] : undefined;
    grid = ws ? (XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, defval: "", raw: false })) : [];
  }
  const [head, ...body] = grid;
  if (!head) return [];
  const keys = head.map((h) => String(h).trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, String(r[i] ?? "").trim()])));
}

/** Opens the print dialog (users choose "Save as PDF" to download). */
export function printPage(title?: string) {
  const old = document.title;
  if (title) document.title = title;
  window.print();
  setTimeout(() => (document.title = old), 500);
}
