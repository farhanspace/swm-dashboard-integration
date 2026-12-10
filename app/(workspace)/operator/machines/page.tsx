import { MachineRunDesk } from "@/components/MachineRunDesk";
import { requirePage } from "@/lib/auth";

export default async function MachinePage() {
  await requirePage(["operator"]);
  return <MachineRunDesk canFile />;
}
