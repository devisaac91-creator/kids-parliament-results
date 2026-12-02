import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download } from "lucide-react";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { useClasses, usePeriods, useScoresForClasses, useSettings, useStudents } from "@/hooks/use-api";
import { Picker, periodOptions, classOptions, subjectOptions } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { SUBJECTS } from "@/constants";
import { downloadClassScoresXlsx, downloadCsv } from "@/lib/export";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/scores")({ head: () => ({ meta: [{ title: "All Scores | Admin | Kids Parliament" }] }), component: AdminScoresRoute });

function AdminScoresRoute() {
  const { data: periods } = usePeriods();
  const { data: classes } = useClasses();
  const { data: allStudents } = useStudents();
  const { data: settings } = useSettings();
  const [periodId, setPeriodId] = useState(periods[0]?.id ?? "");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState("");
  const { data: students } = useStudents({ classId: classId || undefined });
  const classScores = useScoresForClasses(periodId, classes.map((classroom) => classroom.id));
  const scores = classScores[classes.findIndex((classroom) => classroom.id === classId)]?.data ?? [];
  const selectedClass = classes.find((c) => c.id === classId);
  const selectedPeriod = periods.find((p) => p.id === periodId);
  const visibleSubjects = SUBJECTS.filter((s) => !subjectId || s.id === subjectId);
  const rows = [["Student ID", "Student Name", "Gender", ...visibleSubjects.map((s) => s.name)], ...students.map((st) => [st.id, st.fullName, st.gender, ...visibleSubjects.map((sub) => { const entry = scores.find((s) => s.studentId === st.id && s.subjectId === sub.id); return entry?.value === "absent" ? "ABS" : entry?.value ?? "-"; })])];
  const handleCsvExport = () => {
    const filename = `${selectedClass?.name ?? "Class"}_${selectedPeriod?.name ?? "Exam"}_Scores`;
    downloadCsv(`${filename}.csv`, rows);
  };
  const handleExcelExport = () => {
    if (!selectedPeriod) {
      toast.error("Choose an exam period before exporting.");
      return;
    }
    const scoresByClass = new Map(classes.map((classroom, index) => [
      classroom.id,
      classScores[index]?.data ?? [],
    ]));
    const classesForExport = [...classes]
      .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
      .map((classroom) => ({
        name: classroom.name,
        students: allStudents.filter((student) => student.classId === classroom.id),
        scores: scoresByClass.get(classroom.id) ?? [],
      }));
    void downloadClassScoresXlsx(
      `${selectedPeriod.name}_Scores.xlsx`,
      settings.schoolName,
      selectedPeriod,
      classesForExport,
    ).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not export scores.");
    });
  };

  return <RequireRole role="admin"><AppShell roleLabel="Administrator" nav={ADMIN_NAV}><div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-xl font-bold">Score Matrix & Exports</h1><div className="flex gap-2"><Button size="sm" variant="outline" onClick={handleCsvExport}><Download className="mr-1.5 h-4 w-4"/>Export CSV</Button><Button size="sm" variant="outline" onClick={handleExcelExport}><Download className="mr-1.5 h-4 w-4"/>Export Excel (all classes)</Button></div></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Picker label="Exam Period" value={periodId} onChange={setPeriodId} options={periodOptions(periods)}/><Picker label="Class" value={classId} onChange={setClassId} options={classOptions(classes)}/><Picker label="Subject Filter" value={subjectId} onChange={setSubjectId} options={[{ value: "", label: "All 10 Subjects" }, ...subjectOptions()]}/></div><div className="overflow-x-auto rounded-lg border bg-card"><table className="w-full text-left text-xs"><thead className="border-b bg-muted/60 font-semibold text-muted-foreground"><tr><th className="px-3 py-2">Student ID</th><th className="px-3 py-2">Student Name</th>{visibleSubjects.map((s) => <th key={s.id} className="px-3 py-2 text-center">{s.shortName}</th>)}</tr></thead><tbody className="divide-y">{students.map((st) => <tr key={st.id} className="hover:bg-muted/30"><td className="px-3 py-2 font-mono">{st.id}</td><td className="px-3 py-2 font-medium">{st.fullName}</td>{visibleSubjects.map((sub) => { const score = scores.find((s) => s.studentId === st.id && s.subjectId === sub.id); return <td key={sub.id} className="px-3 py-2 text-center">{score?.value === "absent" ? <span className="font-semibold text-destructive">ABS</span> : (score?.value ?? <span className="text-muted-foreground">-</span>)}</td>; })}</tr>)}</tbody></table></div></div></AppShell></RequireRole>;
}
