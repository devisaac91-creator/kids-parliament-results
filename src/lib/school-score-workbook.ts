import type { ExamPeriod, Score, Student } from "@/types";
import { compareStudentsByRoster } from "@/lib/student-order";

// This order matches the school's workbook; J:O contains only non-core subjects.
export const SCHOOL_SCORE_SUBJECT_IDS = ["eng", "math", "sci", "soc", "rme", "ghl", "ctech", "french", "comp", "cad"] as const;

interface SchoolScoreClass {
  className: string;
  students: Student[];
  scores: Score[];
}

interface SchoolScoreExport {
  classes: SchoolScoreClass[];
  period: ExamPeriod;
  schoolName: string;
  examDate: string;
}

function uniqueSheetName(className: string, usedNames: Set<string>) {
  const suffix = /END OF MONTH$/i.test(className.trim()) ? "" : " END OF MONTH";
  const normalized = `${className.trim() || "CLASS"}${suffix}`
    .replace(/[\\/*?:[\]]/g, " ")
    .replace(/^'+|'+$/g, "")
    .toUpperCase();
  const base = (normalized || "CLASS END OF MONTH").slice(0, 31);
  let name = base;
  for (let index = 2; usedNames.has(name.toLowerCase()); index++) {
    const duplicateSuffix = ` (${index})`;
    name = `${base.slice(0, 31 - duplicateSuffix.length)}${duplicateSuffix}`;
  }
  usedNames.add(name.toLowerCase());
  return name;
}

type ExcelJSModule = typeof import("exceljs");
type Worksheet = import("exceljs").Worksheet;

const NAVY = "FF002060";
const HEADER_LABELS = ["English", "Maths", "Science", "Social", "R.M.E", "Twi", "C.Tech", "French", "Comp", "C.Art", "BEST TWO", ""];
const COLUMN_WIDTHS = [6, 19, 8, 14, 32, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9];
const thin = { style: "thin" as const, color: { argb: NAVY } };
const box = { top: thin, left: thin, bottom: thin, right: thin };
const bodyFont = { name: "Cambria", size: 11, color: { argb: "FF000000" } };

// Built from scratch (no template file) so no foreign theme, print or note parts reach Excel.
function addClassSheet(workbook: import("exceljs").Workbook, name: string, schoolName: string) {
  const sheet = workbook.addWorksheet(name, {
    views: [{ state: "frozen", xSplit: 5, ySplit: 5, showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:5" },
  });
  COLUMN_WIDTHS.forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
  [30, 22, 16, 24, 24].forEach((height, index) => { sheet.getRow(index + 1).height = height; });
  const title = sheet.getCell("A1");
  title.value = schoolName.toUpperCase();
  title.font = { name: "Cambria", size: 18, bold: true, color: { argb: NAVY } };
  title.alignment = { horizontal: "center", vertical: "middle" };
  const subtitle = sheet.getCell("A2");
  subtitle.value = "RECORDS ON SPECIAL MONTHLY / MOCK EXAMINATION";
  subtitle.font = { name: "Cambria", size: 15, bold: true, color: { argb: NAVY } };
  subtitle.alignment = { horizontal: "center", vertical: "middle" };
  const headerFont = { name: "Cambria", size: 10, bold: true, color: { argb: "FF000000" } };
  ["NO.", "EXAMINATION DATE", "YEAR", "MONTH", "STUDENT'S NAME", "SUBJECTS"].forEach((label, index) => { sheet.getRow(4).getCell(index + 1).value = label; });
  HEADER_LABELS.forEach((label, index) => { if (label) sheet.getRow(5).getCell(index + 6).value = label; });
  for (let row = 4; row <= 5; row++) {
    for (let col = 1; col <= 17; col++) {
      const cell = sheet.getRow(row).getCell(col);
      cell.font = row === 5 && col >= 6 ? { ...headerFont, size: 11 } : headerFont;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: row === 5 && col >= 6 ? "FFD9D9D9" : "FFFFFFFF" } };
      cell.border = box;
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
  }
  for (const range of ["A1:Q1", "A2:Q3", "A4:A5", "B4:B5", "C4:C5", "D4:D5", "E4:E5", "F4:Q4", "P5:Q5"]) sheet.mergeCells(range);
  return sheet;
}

export async function buildSchoolScoreWorkbook(input: SchoolScoreExport) {
  if (!input.classes.length) throw new Error("There are no classes to export.");
  const ExcelJS: ExcelJSModule = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = input.schoolName;
  workbook.calcProperties.fullCalcOnLoad = true;
  const usedNames = new Set<string>();
  const periodDate = new Date(`${input.period.month}-01T00:00:00Z`);
  const examDate = input.examDate ? new Date(`${input.examDate}T00:00:00Z`) : null;
  const displayDate = examDate ?? periodDate;
  const year = Number.isNaN(displayDate.getTime()) ? "" : String(displayDate.getUTCFullYear());
  const month = Number.isNaN(displayDate.getTime()) ? "" : displayDate.toLocaleString("en-GB", { month: "long", timeZone: "UTC" });

  for (const classData of input.classes) {
    const sheet: Worksheet = addClassSheet(workbook, uniqueSheetName(classData.className, usedNames), input.schoolName);
    const scores = new Map(classData.scores.filter((score) => score.periodId === input.period.id).map((score) => [`${score.studentId}:${score.subjectId}`, score.value]));
    [...classData.students].sort(compareStudentsByRoster).forEach((student, studentIndex) => {
      const rowNumber = studentIndex + 6;
      // Absent students count as 0 so every score cell stays numeric.
      const values = SCHOOL_SCORE_SUBJECT_IDS.map((id) => {
        const value = scores.get(`${student.id}:${id}`);
        return value === "absent" ? 0 : value ?? null;
      });
      const row = sheet.getRow(rowNumber);
      row.height = 24;
      row.getCell(1).value = studentIndex + 1;
      if (examDate) row.getCell(2).value = examDate;
      row.getCell(3).value = { formula: `IF(B${rowNumber}="","${year}",TEXT(B${rowNumber},"YYYY"))`, result: year };
      row.getCell(4).value = { formula: `IF(B${rowNumber}="","${month}",TEXT(B${rowNumber},"MMMM"))`, result: month };
      row.getCell(5).value = student.fullName;
      values.forEach((value, index) => { if (value !== null) row.getCell(index + 6).value = value; });
      const numericOthers = values.slice(4).filter((value): value is number => typeof value === "number").sort((a, b) => b - a);
      [1, 2].forEach((rank) => {
        const best = numericOthers[rank - 1];
        row.getCell(15 + rank).value = {
          formula: `IF(COUNT($J${rowNumber}:$O${rowNumber})<${rank},"",LARGE($J${rowNumber}:$O${rowNumber},${rank}))`,
          ...(best === undefined ? {} : { result: best }),
        };
      });
      for (let col = 1; col <= 17; col++) {
        const cell = row.getCell(col);
        cell.font = { ...bodyFont, bold: col >= 16 };
        cell.border = box;
        cell.alignment = { vertical: "middle", horizontal: col === 5 ? "left" : "center", wrapText: col === 5 };
      }
      row.getCell(2).numFmt = "dd/mm/yyyy";
    });
  }
  return workbook;
}

export async function prepareSchoolScoreExport(input: SchoolScoreExport): Promise<Blob> {
  const workbook = await buildSchoolScoreWorkbook(input);
  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}