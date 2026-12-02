import type { ExamPeriod, Score, Student } from "@/types";

// This order matches the school's workbook; J:O contains only non-core subjects.
export const SCHOOL_SCORE_SUBJECT_IDS = ["eng", "math", "sci", "soc", "rme", "ghl", "ctech", "french", "comp", "cad"] as const;

interface SchoolScoreExport {
  students: Student[];
  scores: Score[];
  period: ExamPeriod;
  schoolName: string;
  className: string;
  examDate: string;
}

export async function buildSchoolScoreWorkbook(input: SchoolScoreExport, templateBytes?: ArrayBuffer) {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  let bytes = templateBytes;
  if (!bytes) {
    const response = await fetch("/downloads/school-scores-template.xlsx");
    if (!response.ok) throw new Error("The school Excel template could not be loaded. Please try again.");
    bytes = await response.arrayBuffer();
  }
  await workbook.xlsx.load(bytes);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("The school Excel template is missing its worksheet.");
  sheet.name = input.className.replace(/[\\/*?:[\]]/g, " ").slice(0, 31) || "School Scores";
  sheet.getCell("A1").value = input.schoolName.toUpperCase();
  workbook.calcProperties.fullCalcOnLoad = true;
  const scores = new Map(input.scores.filter((s) => s.periodId === input.period.id).map((s) => [`${s.studentId}:${s.subjectId}`, s.value]));
  const periodDate = new Date(`${input.period.month}-01T00:00:00Z`);
  const examDate = input.examDate ? new Date(`${input.examDate}T00:00:00Z`) : null;
  const displayDate = examDate ?? periodDate;
  const year = Number.isNaN(displayDate.getTime()) ? "" : String(displayDate.getUTCFullYear());
  const month = Number.isNaN(displayDate.getTime()) ? "" : displayDate.toLocaleString("en-GB", { month: "long", timeZone: "UTC" });

  input.students.forEach((student, index) => {
    const rowNumber = index + 6;
    const values = SCHOOL_SCORE_SUBJECT_IDS.map((id) => scores.get(`${student.id}:${id}`) ?? null);
    const row = sheet.getRow(rowNumber);
    row.values = [index + 1, examDate, null, null, student.fullName, ...values.map((v) => v === "absent" ? "ABS" : v)];
    row.height = 24;
    row.eachCell({ includeEmpty: true }, (cell) => {
      // Reuse the template's own font and border rather than imposing a new report style.
      cell.font = { ...sheet.getCell("F5").font, bold: false };
      cell.border = sheet.getCell("F5").border;
      cell.alignment = { vertical: "middle", horizontal: Number(cell.col) === 5 ? "left" : "center", wrapText: true };
      if (cell.value === "ABS") cell.note = "Absent; not a numeric mark.";
    });
    sheet.getCell(`B${rowNumber}`).numFmt = "dd/mm/yyyy";
    sheet.getCell(`C${rowNumber}`).value = { formula: `IF(B${rowNumber}="","${year}",TEXT(B${rowNumber},"YYYY"))`, result: year };
    sheet.getCell(`D${rowNumber}`).value = { formula: `IF(B${rowNumber}="","${month}",TEXT(B${rowNumber},"MMMM"))`, result: month };
    const numericOthers = values.slice(4).filter((value): value is number => typeof value === "number").sort((a, b) => b - a);
    for (const rank of [1, 2]) {
      const cell = sheet.getCell(`${rank === 1 ? "P" : "Q"}${rowNumber}`);
      cell.value = {
        formula: `IF(COUNT($J${rowNumber}:$O${rowNumber})<${rank},"",LARGE($J${rowNumber}:$O${rowNumber},${rank}))`,
        result: numericOthers[rank - 1] ?? "",
      };
      cell.font = { ...sheet.getCell("F5").font, bold: true };
      cell.border = sheet.getCell("F5").border;
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.note = "Automatically selects from RME, Twi, Career Technology, French, Computing and Creative Arts only. Core subjects are excluded.";
    }
  });
  sheet.views = [{ state: "frozen", xSplit: 5, ySplit: 5, showGridLines: false }];
  sheet.pageSetup = { ...sheet.pageSetup, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printArea: `A1:Q${Math.max(5, input.students.length + 5)}`, printTitlesRow: "1:5" };
  return workbook;
}

export async function prepareSchoolScoreExport(input: SchoolScoreExport): Promise<Blob> {
  const workbook = await buildSchoolScoreWorkbook(input);
  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}