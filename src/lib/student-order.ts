import type { Student } from "@/types";

function validPosition(student: Student) {
  return Number.isInteger(student.rosterPosition) && student.rosterPosition > 0
    ? student.rosterPosition
    : Number.MAX_SAFE_INTEGER;
}

/** Class lists follow the school's spreadsheet row order, never score or name rank. */
export function compareStudentsByRoster(a: Student, b: Student) {
  const classOrder = a.classId.localeCompare(b.classId, undefined, { numeric: true });
  if (classOrder) return classOrder;
  return validPosition(a) - validPosition(b)
    || a.fullName.localeCompare(b.fullName)
    || a.id.localeCompare(b.id);
}

/** New and moved students go after the existing class list; bulk rows retain file order. */
export function nextRosterPosition(students: Student[], classId: string) {
  let count = 0;
  let highest = 0;
  for (const student of students) {
    if (student.classId !== classId) continue;
    count += 1;
    if (Number.isInteger(student.rosterPosition) && student.rosterPosition > 0) {
      highest = Math.max(highest, student.rosterPosition);
    }
  }
  return Math.max(count, highest) + 1;
}
