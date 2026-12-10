import { CompanyUsersDesk } from "@/components/CompanyUsersDesk";
import { requirePage } from "@/lib/auth";

export default async function CompanyUsersPage() {
  await requirePage(["company", "admin"]);
  return <CompanyUsersDesk />;
}
