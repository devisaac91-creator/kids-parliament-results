import { describe, expect, it } from "vitest";
import type { ExamPeriod, Score, Student } from "@/types";
import { buildClassScoresWorkbook, buildMonthlyScoreRows } from "./export";

const period: ExamPeriod = {
  id: "period-1",
  name: "October 2026",
  month: "2026-10",
  status: "closed",
  createdAt: "2026-10-01T00:00:00.000Z",
};

const student: Student = {
  id: "student-1",
  fullName: "Example Student",
  gender: "F",
  classId: "class-1",
  parentCode: "code-1",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
};

function score(subjectId: string, value: Score["value"]): Score {
  return {
    id: `${student.id}-${subjectId}`,
    studentId: student.id,
    subjectId,
    periodId: period.id,
    value,
    updatedAt: period.createdAt,
    updatedBy: "admin",
  };
}

describe("monthly score export", () => {
  it("matches the template columns and calculates the top two non-core scores", () => {
    const rows = buildMonthlyScoreRows(
      [student],
      [
        score("eng", 100),
        score("math", 99),
        score("sci", 98),
        score("soc", 97),
        score("rme", 88),
        score("ghl", 72),
        score("ctech", 65),
        score("french", 64),
        score("comp", 90),
        score("cad", 10),
      ],
      period,
      "Example School",
    );

    expect(rows[0]?.[0]).toBe("Example School");
    expect(rows[3]).toEqual(["NO.", "EXAMINATION DATE", "YEAR", "MONTH", "STUDENT'S NAME", "SUBJECTS"]);
    expect(rows[4]).toEqual(["", "", "", "", "", "English", "Maths", "Science", "Social", "R.M.E", "Twi", "C.Tech", "French", "Comp", "C.Art", "BEST TWO", ""]);
    expect(rows[5]).toEqual([1, "", 2026, "October", "Example Student", 100, 99, 98, 97, 88, 72, 65, 64, 90, 10, 90, 88]);
  });

  it("keeps missing electives blank and treats an entered absence as zero", () => {
    const rows = buildMonthlyScoreRows(
      [student],
      [score("math", 90), score("rme", "absent")],
      period,
      "Example School",
    );

    expect(rows[5]?.[5]).toBe("");
    expect(rows[5]?.[9]).toBe("ABS");
    expect(rows[5]?.[15]).toBe(0);
    expect(rows[5]?.[16]).toBe("");
  });

  it("creates one correctly named, template-shaped worksheet for every class", async () => {
    const workbook = await buildClassScoresWorkbook("Example School", period, [
      { name: "Form 2", students: [student], scores: [score("rme", 75), score("ghl", 65)] },
      { name: "Form 1", students: [], scores: [] },
    ]);

    expect(workbook.SheetNames).toEqual(["FORM 2 END OF MONTH", "FORM 1 END OF MONTH"]);
    const XLSX = await import("xlsx");
    const serialized = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    const exported = XLSX.read(serialized, { cellStyles: true });
    const sheet = exported.Sheets["FORM 2 END OF MONTH"];
    expect(sheet?.["!merges"]).toHaveLength(9);
    expect(sheet?.["!cols"]).toHaveLength(17);
    expect(sheet?.["P6"]?.v).toBe(75);
    expect(sheet?.["Q6"]?.v).toBe(65);
  });
});
