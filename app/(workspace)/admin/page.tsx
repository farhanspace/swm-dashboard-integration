import { AdminDesk } from "@/components/AdminDesk";
import { requirePage } from "@/lib/auth";

export default async function AdminPage() {
  await requirePage(["admin"]);
  return <AdminDesk />;
}
