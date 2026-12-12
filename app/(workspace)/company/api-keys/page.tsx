import { ApiKeysDesk } from "@/components/ApiKeysDesk";
import { requirePage } from "@/lib/auth";

export default async function CompanyApiKeysPage() {
  await requirePage(["company", "admin"]);
  return <ApiKeysDesk />;
}
