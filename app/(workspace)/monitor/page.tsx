import { MonitorDesk } from "@/components/MonitorDesk";
import { requirePage } from "@/lib/auth";

export default async function MonitorPage() {
  await requirePage(["monitor", "admin"]);
  return <MonitorDesk />;
}
