import { pageHead } from "@/components/route-meta";
import { createFileRoute } from "@tanstack/react-router";
import { SignInPage } from "@/components/screens/public";

export const Route = createFileRoute("/signin")({
  head: () => pageHead("Staff Sign In", "Sign in to manage examination scores at Kids Parliament Educational Centre."),
  component: SignInRoute,
});

function SignInRoute() {
  return <SignInPage />;
}
