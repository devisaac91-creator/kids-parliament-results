import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { StudentsPage } from "@/components/screens/students";

export const Route = createFileRoute("/admin/students")({ head: () => pageHead("Student Management", "Manage student records and classes at Kids Parliament Educational Centre."), component: () => <RequireRole role="admin"><AppShell roleLabel="Administrator" nav={ADMIN_NAV}><StudentsPage /></AppShell></RequireRole> });
