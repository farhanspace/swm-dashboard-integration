import { FillDesk } from "@/components/FillDesk";
import { requirePage } from "@/lib/auth";

export default async function FillPage() {
  await requirePage(["operator"]);
  return <FillDesk canFile />;
}
