import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { ParentPage } from "@/components/screens/public";

export const Route = createFileRoute("/parent")({
  head: () => pageHead("Parent Results Portal", "View published student examination results at Kids Parliament Educational Centre."),
  component: ParentRoute,
});

function ParentRoute() {
  return <ParentPage />;
}
