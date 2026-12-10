import { HospitalDesk } from "@/components/HospitalDesk";
import { requirePage } from "@/lib/auth";

export default async function HospitalPage() {
  await requirePage(["hospital_management"]);
  return <HospitalDesk />;
}
