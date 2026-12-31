import { redirect } from "next/navigation";
import { requirePage } from "@/lib/auth";

export default async function HospitalPage() {
  await requirePage(["hospital_management"]);
  redirect("/hospital/contract");
}
