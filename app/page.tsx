import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { homeFor, type Role } from "@/lib/types";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  redirect(homeFor(user.role as Role));
}
