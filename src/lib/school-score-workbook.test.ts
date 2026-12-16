import { describe, expect, it } from "vitest";
import { buildSchoolScoreWorkbook } from "./school-score-workbook";
import type { Score, StoredScoreValue, Student } from "@/types";

const student: Student = { id: "test-student", fullName: "Test Student", gender: "F", classId: "basic9", rosterPosition: 1, parentCode: "", status: "active", createdAt: "2026-12-02" };
async function build(values: Record<string, StoredScoreValue>) {
  const scores: Score[] = Object.entries(values).map(([subjectId, value]) => ({ id: subjectId, studentId: student.id, subjectId, periodId: "exam", value, updatedAt: "2026-12-02", updatedBy: "admin" }));
  return buildSchoolScoreWorkbook({
    classes: [{ students: [student], scores, className: "Basic 9" }],
    period: { id: "exam", name: "November 2026", month: "2026-11", status: "open", createdAt: "2026-11-01" },
    schoolName: "Kids Parliament Educational Centre",
    examDate: "2026-11-16",
  });
}

describe("school Excel best-two rules", () => {
  it("selects the two highest non-core scores, never English, Maths, Science or Social Studies", async () => {
    const workbook = await build({ eng: 100, math: 99, sci: 98, soc: 97, rme: 77, ghl: 51, ctech: 50, comp: 67, cad: 61 });
    const sheet = workbook.worksheets[0];
    expect(sheet?.getCell("P6").value).toEqual({ formula: 'IF(COUNT($J6:$O6)<1,"",LARGE($J6:$O6,1))', result: 77 });
    expect(sheet?.getCell("Q6").value).toEqual({ formula: 'IF(COUNT($J6:$O6)<2,"",LARGE($J6:$O6,2))', result: 67 });
  });
  it("allows two equal best marks from different non-core subjects", async () => {
    const workbook = await build({ rme: 85, french: 85, comp: 70 });
    expect(workbook.worksheets[0]?.getCell("P6").result).toBe(85);
    expect(workbook.worksheets[0]?.getCell("Q6").result).toBe(85);
  });
  it("keeps a numeric zero and leaves the second result blank when only one mark is entered", async () => {
    const workbook = await build({ rme: 0 });
    expect(workbook.worksheets[0]?.getCell("P6").result).toBe(0);
    expect(workbook.worksheets[0]?.getCell("Q6").result).toBeUndefined();
  });
  it("records an absent student as 0 and counts it toward best two", async () => {
    const workbook = await build({ rme: "absent", comp: 60 });
    expect(workbook.worksheets[0]?.getCell("J6").value).toBe(0);
    expect(workbook.worksheets[0]?.getCell("Q6").result).toBe(0);
  });
  it("writes names in spreadsheet roster order even when the input is alphabetical", async () => {
    const students = [
      { ...student, id: "barak", fullName: "BARAK OSEI OFORI", rosterPosition: 8 },
      { ...student, id: "ewura", fullName: "EWURA-ABENA AMFO", rosterPosition: 3 },
      { ...student, id: "ibrahim", fullName: "IBRAHIM ZAKARIAH", rosterPosition: 2 },
      { ...student, id: "julian", fullName: "JULIAN OTENG", rosterPosition: 1 },
    ];
    const workbook = await buildSchoolScoreWorkbook({
      classes: [{ students, scores: [], className: "Form 3" }],
      period: { id: "exam", name: "November 2026", month: "2026-11", status: "open", createdAt: "2026-11-01" },
      schoolName: "Kids Parliament Educational Centre",
      examDate: "",
    });
    const sheet = workbook.worksheets[0];
    expect([6, 7, 8, 9].map((row) => sheet?.getCell(`E${row}`).value)).toEqual([
      "JULIAN OTENG", "IBRAHIM ZAKARIAH", "EWURA-ABENA AMFO", "BARAK OSEI OFORI",
    ]);
  });
  it("creates a formatted worksheet for every class", async () => {
    const workbook = await buildSchoolScoreWorkbook({
      classes: [
        { className: "Form 3", students: [student], scores: [{ id: "rme", studentId: student.id, subjectId: "rme", periodId: "exam", value: 80, updatedAt: "2026-12-02", updatedBy: "admin" }] },
        { className: "Form 2", students: [], scores: [] },
      ],
      period: { id: "exam", name: "November 2026", month: "2026-11", status: "open", createdAt: "2026-11-01" },
      schoolName: "Kids Parliament Educational Centre",
      examDate: "",
    });
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["FORM 3 END OF MONTH", "FORM 2 END OF MONTH"]);
    expect(workbook.worksheets[0]?.getCell("P6").result).toBe(80);
    expect(workbook.worksheets[1]?.getCell("F5").fill).toEqual(workbook.worksheets[0]?.getCell("F5").fill);
  });
});