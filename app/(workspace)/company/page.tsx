import { CompanyDesk } from "@/components/CompanyDesk";
import { requirePage } from "@/lib/auth";

export default async function CompanyPage() {
  await requirePage(["company", "admin"]);
  return <CompanyDesk />;
}
