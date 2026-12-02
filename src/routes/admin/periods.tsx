import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { PeriodsPage } from "@/components/screens/management";

export const Route = createFileRoute("/admin/periods")({ head: () => pageHead("Exam Period Management", "Manage monthly examination periods and publication status."), component: () => <RequireRole role="admin"><AppShell roleLabel="Administrator" nav={ADMIN_NAV}><PeriodsPage /></AppShell></RequireRole> });
