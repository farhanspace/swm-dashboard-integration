import { ValidationDesk } from "@/components/ValidationDesk";
import { requirePage } from "@/lib/auth";

export default async function ValidationPage() {
  await requirePage(["company", "admin"]);
  return <ValidationDesk />;
}
