import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { useClasses, usePeriods, useScoresForClasses, useSettings, useStudents } from "@/hooks/use-api";
import { Picker, periodOptions, classOptions, subjectOptions } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SUBJECTS } from "@/constants";
import { downloadCsv, triggerDownload } from "@/lib/export";
import { pageHead } from "@/components/route-meta";

export const Route = createFileRoute("/admin/scores")({
  head: () => pageHead("Score Matrix & School Excel Export", "Review class scores and export the official school workbook with automatic best-two non-core marks."),
  component: AdminScoresRoute,
});

function AdminScoresRoute() {
  const { data: periods } = usePeriods();
  const { data: classes } = useClasses();
  const { data: allStudents } = useStudents();
  const { data: settings } = useSettings();
  const [periodId, setPeriodId] = useState(periods[0]?.id ?? "");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState("");
  const [examDate, setExamDate] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState<{ blob: Blob; filename: string; key: string } | null>(null);
  const { data: students } = useStudents({ classId: classId || undefined });
  const classScores = useScoresForClasses(periodId, classes.map((classroom) => classroom.id));
  const scoresByClass = new Map(classes.map((classroom, index) => [
    classroom.id,
    classScores[index]?.data ?? [],
  ]));
  const scores = scoresByClass.get(classId) ?? [];
  const selectedClass = classes.find((classroom) => classroom.id === classId);
  const selectedPeriod = periods.find((period) => period.id === periodId);
  const visibleSubjects = SUBJECTS.filter((subject) => !subjectId || subject.id === subjectId);
  const rows = [
    ["Student ID", "Student Name", "Gender", ...visibleSubjects.map((subject) => subject.name)],
    ...students.map((student) => [
      student.id,
      student.fullName,
      student.gender,
      ...visibleSubjects.map((subject) => {
        const score = scores.find((entry) => entry.studentId === student.id && entry.subjectId === subject.id);
        return score?.value === "absent" ? "ABS" : score?.value ?? "-";
      }),
    ]),
  ];
  const classesForExport = [...classes]
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
    .map((classroom) => ({
      className: classroom.name,
      students: allStudents.filter((student) => student.classId === classroom.id),
      scores: scoresByClass.get(classroom.id) ?? [],
    }));
  const exportKey = JSON.stringify([periodId, examDate, classesForExport, settings.schoolName]);
  useEffect(() => { setPrepared(null); }, [exportKey]);

  const handleExport = async (format: "csv" | "xlsx") => {
    const filename = `${selectedClass?.name ?? "Class"}_${selectedPeriod?.name ?? "Exam"}_Scores`;
    if (format === "csv") {
      downloadCsv(`${filename}.csv`, rows);
      return;
    }
    if (!selectedPeriod || preparing) return;

    setPreparing(true);
    try {
      const { prepareSchoolScoreExport } = await import("@/lib/school-score-workbook");
      const blob = await prepareSchoolScoreExport({
        classes: classesForExport,
        period: selectedPeriod,
        schoolName: settings.schoolName,
        examDate,
      });
      setPrepared({
        blob,
        filename: `${selectedPeriod.name}_Scores.xlsx`,
        key: exportKey,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Excel export failed. Please try again.");
    } finally {
      setPreparing(false);
    }
  };

  return (
    <RequireRole role="admin">
      <AppShell roleLabel="Administrator" nav={ADMIN_NAV}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold">Score Matrix & Exports</h1>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void handleExport("csv")}>
                <Download className="mr-1.5 h-4 w-4" />Export CSV
              </Button>
              {prepared?.key === exportKey ? (
                <Button size="sm" onClick={() => triggerDownload(prepared.blob, prepared.filename)}>
                  <Download className="mr-1.5 h-4 w-4" />Download Excel (all classes)
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={preparing || !selectedPeriod || !classes.length}
                  onClick={() => void handleExport("xlsx")}
                >
                  {preparing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
                  {preparing ? "Preparing Excel…" : "Export Excel (all classes)"}
                </Button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Picker label="Exam Period" value={periodId} onChange={setPeriodId} options={periodOptions(periods)} />
            <Picker label="Class" value={classId} onChange={setClassId} options={classOptions(classes)} />
            <Picker label="Subject Filter" value={subjectId} onChange={setSubjectId} options={[{ value: "", label: "All 10 Subjects" }, ...subjectOptions()]} />
            <div className="space-y-1.5">
              <label htmlFor="export-exam-date" className="text-sm font-medium">Examination date (optional)</label>
              <Input id="export-exam-date" type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} />
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/60 font-semibold text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Student ID</th>
                  <th className="px-3 py-2">Student Name</th>
                  {visibleSubjects.map((subject) => <th key={subject.id} className="px-3 py-2 text-center">{subject.shortName}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2 font-mono">{student.id}</td>
                    <td className="px-3 py-2 font-medium">{student.fullName}</td>
                    {visibleSubjects.map((subject) => {
                      const score = scores.find((entry) => entry.studentId === student.id && entry.subjectId === subject.id);
                      return (
                        <td key={subject.id} className="px-3 py-2 text-center">
                          {score?.value === "absent" ? <span className="font-semibold text-destructive">ABS</span> : (score?.value ?? <span className="text-muted-foreground">-</span>)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </AppShell>
    </RequireRole>
  );
}
