import { CompanyContract } from "@/components/CompanyContract";
import { requirePage } from "@/lib/auth";

export default async function CompanyContractPage() {
  await requirePage(["company", "admin"]);
  return <CompanyContract />;
}
