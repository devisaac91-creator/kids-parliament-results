import type { ExamPeriod, Score, Student } from "@/types";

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

function copyTemplateSheet(
  workbook: import("exceljs").Workbook,
  template: import("exceljs").Worksheet,
  name: string,
) {
  const sheet = workbook.addWorksheet(name);
  sheet.properties = structuredClone(template.properties);
  sheet.pageSetup = structuredClone(template.pageSetup);
  sheet.views = structuredClone(template.views);
  sheet.headerFooter = structuredClone(template.headerFooter);
  sheet.state = template.state;
  template.columns.forEach((source, index) => {
    const target = sheet.getColumn(index + 1);
    if (source.width !== undefined) target.width = source.width;
    if (source.hidden !== undefined) target.hidden = source.hidden;
    if (source.outlineLevel !== undefined) target.outlineLevel = source.outlineLevel;
    target.style = structuredClone(source.style ?? {});
  });
  for (let rowNumber = 1; rowNumber <= 5; rowNumber++) {
    const sourceRow = template.getRow(rowNumber);
    const targetRow = sheet.getRow(rowNumber);
    targetRow.height = sourceRow.height;
    targetRow.hidden = sourceRow.hidden;
    for (let columnNumber = 1; columnNumber <= 17; columnNumber++) {
      const sourceCell = sourceRow.getCell(columnNumber);
      const targetCell = targetRow.getCell(columnNumber);
      targetCell.value = sourceCell.value;
      targetCell.style = structuredClone(sourceCell.style);
    }
  }
  for (const merge of template.model.merges ?? []) sheet.mergeCells(merge);
  return sheet;
}

export async function buildSchoolScoreWorkbook(input: SchoolScoreExport, templateBytes?: ArrayBuffer) {
  if (!input.classes.length) throw new Error("There are no classes to export.");
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  let bytes = templateBytes;
  if (!bytes) {
    const response = await fetch("/downloads/school-scores-template.xlsx");
    if (!response.ok) throw new Error("The school Excel template could not be loaded. Please try again.");
    bytes = await response.arrayBuffer();
  }
  await workbook.xlsx.load(bytes);
  // Comments (VML notes) from ExcelJS make desktop Excel "repair" the file and drop all rows, so strip them.
  workbook.worksheets.forEach((sheet) => sheet.eachRow({ includeEmpty: true }, (row) => row.eachCell({ includeEmpty: true }, (cell) => { if (cell.note) cell.note = undefined as never; })));
  const template = workbook.worksheets[0];
  if (!template) throw new Error("The school Excel template is missing its worksheet.");
  const usedNames = new Set<string>();
  const sheets = input.classes.map((classData, index) => {
    const name = uniqueSheetName(classData.className, usedNames);
    if (index === 0) {
      template.name = name;
      return template;
    }
    return copyTemplateSheet(workbook, template, name);
  });
  workbook.calcProperties.fullCalcOnLoad = true;
  const periodDate = new Date(`${input.period.month}-01T00:00:00Z`);
  const examDate = input.examDate ? new Date(`${input.examDate}T00:00:00Z`) : null;
  const displayDate = examDate ?? periodDate;
  const year = Number.isNaN(displayDate.getTime()) ? "" : String(displayDate.getUTCFullYear());
  const month = Number.isNaN(displayDate.getTime()) ? "" : displayDate.toLocaleString("en-GB", { month: "long", timeZone: "UTC" });

  input.classes.forEach((classData, index) => {
    const sheet = sheets[index];
    if (!sheet) return;
    sheet.getCell("A1").value = input.schoolName.toUpperCase();
    const scores = new Map(classData.scores.filter((score) => score.periodId === input.period.id).map((score) => [`${score.studentId}:${score.subjectId}`, score.value]));
    classData.students.forEach((student, studentIndex) => {
      const rowNumber = studentIndex + 6;
      const values = SCHOOL_SCORE_SUBJECT_IDS.map((id) => scores.get(`${student.id}:${id}`) ?? null);
      const row = sheet.getRow(rowNumber);
      row.values = [studentIndex + 1, examDate, null, null, student.fullName, ...values.map((value) => value === "absent" ? 0 : value)];
      row.height = 24;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { ...sheet.getCell("F5").font, bold: false };
        cell.border = sheet.getCell("F5").border;
        cell.alignment = { vertical: "middle", horizontal: Number(cell.col) === 5 ? "left" : "center", wrapText: true };
      });
      sheet.getCell(`B${rowNumber}`).numFmt = "dd/mm/yyyy";
      sheet.getCell(`C${rowNumber}`).value = { formula: `IF(B${rowNumber}="","${year}",TEXT(B${rowNumber},"YYYY"))`, result: year };
      sheet.getCell(`D${rowNumber}`).value = { formula: `IF(B${rowNumber}="","${month}",TEXT(B${rowNumber},"MMMM"))`, result: month };
      const numericOthers = values.slice(4).map((value) => value === "absent" ? 0 : value).filter((value): value is number => typeof value === "number").sort((a, b) => b - a);
      for (const rank of [1, 2]) {
        const cell = sheet.getCell(`${rank === 1 ? "P" : "Q"}${rowNumber}`);
        cell.value = {
          formula: `IF(COUNT($J${rowNumber}:$O${rowNumber})<${rank},"",LARGE($J${rowNumber}:$O${rowNumber},${rank}))`,
          ...(numericOthers[rank - 1] === undefined ? {} : { result: numericOthers[rank - 1] }),
        };
        cell.font = { ...sheet.getCell("F5").font, bold: true };
        cell.border = sheet.getCell("F5").border;
        cell.alignment = { vertical: "middle", horizontal: "center" };
      }
    });
    sheet.views = [{ state: "frozen", xSplit: 5, ySplit: 5, showGridLines: false }];
    sheet.pageSetup = {
      ...sheet.pageSetup,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printArea: `A1:Q${Math.max(5, classData.students.length + 5)}`,
      printTitlesRow: "1:5",
    };
  });
  return workbook;
}

export async function prepareSchoolScoreExport(input: SchoolScoreExport): Promise<Blob> {
  const workbook = await buildSchoolScoreWorkbook(input);
  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}