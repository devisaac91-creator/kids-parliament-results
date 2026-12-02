import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireRole } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/admin-nav";
import { ClassesPage } from "@/components/screens/management";

export const Route = createFileRoute("/admin/classes")({ head: () => pageHead("School Classes", "Manage classes and student promotion at Kids Parliament Educational Centre."), component: () => <RequireRole role="admin"><AppShell roleLabel="Administrator" nav={ADMIN_NAV}><ClassesPage /></AppShell></RequireRole> });
