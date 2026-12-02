import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { SignUpPage } from "@/components/screens/public";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Teacher Registration", "Register a teacher account for Kids Parliament Educational Centre."),
  component: SignUpRoute,
});

function SignUpRoute() {
  return <SignUpPage />;
}
