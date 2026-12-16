import { describe, expect, it } from "vitest";
import { compareStudentsByRoster, nextRosterPosition } from "./student-order";
import type { Student } from "@/types";

function student(id: string, fullName: string, rosterPosition: number): Student {
  return { id, fullName, gender: "F", classId: "c9", rosterPosition, parentCode: "", status: "active", createdAt: "2026-11-01" };
}

describe("school class-list order", () => {
  it("uses the spreadsheet row order instead of alphabetically sorting names", () => {
    const students = [
      student("new", "A New Student", 16),
      student("barak", "BARAK OSEI OFORI", 8),
      student("julian", "JULIAN OTENG", 1),
      student("ibrahim", "IBRAHIM ZAKARIAH", 2),
    ];
    expect([...students].sort(compareStudentsByRoster).map((entry) => entry.fullName)).toEqual([
      "JULIAN OTENG",
      "IBRAHIM ZAKARIAH",
      "BARAK OSEI OFORI",
      "A New Student",
    ]);
  });

  it("appends new students after the existing class list", () => {
    const students = Array.from({ length: 15 }, (_, index) => student(String(index), `Student ${index + 1}`, index + 1));
    expect(nextRosterPosition(students, "c9")).toBe(16);
    expect(nextRosterPosition(students, "c8")).toBe(1);
  });
});
