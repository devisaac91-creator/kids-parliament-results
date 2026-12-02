import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Printer } from "lucide-react";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { useClasses, usePeriods, useClassAnalysis } from "@/hooks/use-api";
import { Picker, periodOptions, classOptions } from "@/components/pickers";
import { ReportView } from "@/components/report-view";
import { Button } from "@/components/ui/button";
import { printPage } from "@/lib/export";

export const Route = createFileRoute("/admin/reports")({ head: () => pageHead("Class Performance Reports", "Review class subject performance and examination analysis."), component: AdminReportsRoute });

function AdminReportsRoute() {
  const { data: periods } = usePeriods(); const { data: classes } = useClasses();
  const [periodId, setPeriodId] = useState(periods[0]?.id ?? ""); const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const { data: analysis } = useClassAnalysis(periodId, classId);
  return <RequireRole role="admin"><AppShell roleLabel="Administrator" nav={ADMIN_NAV}><div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><h1 className="text-xl font-bold">Subject Performance Analysis</h1><Button size="sm" onClick={() => printPage("Class performance report") }><Printer className="mr-1.5 h-4 w-4"/>Print / Save PDF</Button></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:hidden"><Picker label="Exam Period" value={periodId} onChange={setPeriodId} options={periodOptions(periods)}/><Picker label="Class" value={classId} onChange={setClassId} options={classOptions(classes)}/></div>{analysis ? <div className="overflow-x-auto"><ReportView data={analysis}/></div> : <p className="text-sm text-muted-foreground">Select a period and class to preview performance.</p>}</div></AppShell></RequireRole>;
}
