import { ReportsDesk } from "@/components/ReportsDesk";
import { requirePage } from "@/lib/auth";

export default async function ReportsPage() {
  await requirePage(["company", "admin"]);
  return <ReportsDesk />;
}
