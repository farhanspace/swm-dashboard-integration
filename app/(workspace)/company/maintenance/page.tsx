import { MaintenanceDesk } from "@/components/MaintenanceDesk";
import { requirePage } from "@/lib/auth";

export default async function MaintenancePage() {
  await requirePage(["company", "admin"]);
  return <MaintenanceDesk />;
}
