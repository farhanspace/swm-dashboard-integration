import { OperatorDesk } from "@/components/OperatorDesk";
import { requirePage } from "@/lib/auth";

export default async function OperatorPage() {
  await requirePage(["operator"]);
  return <OperatorDesk />;
}
