import { IncomeDesk } from "@/components/IncomeDesk";
import { requirePage } from "@/lib/auth";

export default async function IncomePage() {
  await requirePage(["company", "admin"]);
  return <IncomeDesk />;
}
