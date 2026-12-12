import { CompanyMachines } from "@/components/CompanyMachines";
import { requirePage } from "@/lib/auth";

export default async function CompanyMachinesPage() {
  await requirePage(["company", "admin"]);
  return <CompanyMachines />;
}
