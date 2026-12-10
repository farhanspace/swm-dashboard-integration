import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSessionUser } from "@/lib/auth";
import { homeFor, type Role } from "@/lib/types";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(homeFor(user.role as Role));
  return <LoginForm />;
}
