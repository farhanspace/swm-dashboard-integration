import { FinanceDesk } from "@/components/FinanceDesk";
import { requirePage } from "@/lib/auth";

export default async function FinancePage() {
  await requirePage(["company", "admin"]);
  return <FinanceDesk />;
}
