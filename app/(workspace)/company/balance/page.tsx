import { BalanceDesk } from "@/components/BalanceDesk";
import { requirePage } from "@/lib/auth";

export default async function BalancePage() {
  await requirePage(["company", "admin"]);
  return <BalanceDesk />;
}
