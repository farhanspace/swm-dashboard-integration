import { prisma } from "./prisma";
import { contractKey } from "./contract-month";

function sameHospital(left: string | null | undefined, right: string | null | undefined) {
  return (left || "").trim().toLowerCase() === (right || "").trim().toLowerCase() && Boolean((left || "").trim());
}

export async function findHospitalContract(user: { id: string; hospitalName: string | null }, month: string) {
  const own = await prisma.supplyContract.findUnique({
    where: contractKey(user.id, month),
    include: { hospital: true },
  });
  if (own?.sourcePdf) return own;

  const sent = await prisma.supplyContract.findMany({
    where: { month, sourcePdf: { not: null } },
    include: { hospital: true },
    orderBy: { updatedAt: "desc" },
  });
  const named = sent.find((row) => sameHospital(row.hospital.hospitalName, user.hospitalName));
  if (named) return named;
  if (sent.length === 1) return sent[0];
  return own;
}
