import { CompanyOperations } from "@/components/CompanyOperations";
import { requirePage } from "@/lib/auth";

export default async function OperationsPage() {
  await requirePage(["company", "admin"]);
  return <CompanyOperations />;
}
