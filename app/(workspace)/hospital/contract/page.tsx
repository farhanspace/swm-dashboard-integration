import { HospitalContract } from "@/components/HospitalContract";
import { requirePage } from "@/lib/auth";

export default async function HospitalContractPage() {
  await requirePage(["hospital_management"]);
  return <HospitalContract />;
}
