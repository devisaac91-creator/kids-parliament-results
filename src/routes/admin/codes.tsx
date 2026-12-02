import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { StudentsPage } from "@/components/screens/students";

export const Route = createFileRoute("/admin/codes")({ head: () => pageHead("Parent Access Codes", "Manage secure parent access codes for school examination results."), component: () => <RequireRole role="admin"><AppShell roleLabel="Administrator" nav={ADMIN_NAV}><StudentsPage codes /></AppShell></RequireRole> });
