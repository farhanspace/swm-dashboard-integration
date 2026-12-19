import { ApiKeysDesk } from "@/components/ApiKeysDesk";
import { requirePage } from "@/lib/auth";

export default async function AdminApiKeysPage() {
  await requirePage(["admin"]);
  return <ApiKeysDesk />;
}
