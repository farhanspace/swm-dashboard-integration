import { prisma } from "./prisma";
import { findHospitalContract } from "./hospital-contract";

type Reader = { id: string; role: string; hospitalName?: string | null };

function urlOf(name: string) {
  return `/api/files/${name}`;
}

async function hospitalCanReadContract(user: Reader, name: string) {
  const contracts = await prisma.supplyContract.findMany({
    where: { OR: [{ signatureFile: name }, { sourcePdf: name }, { signedPdf: name }] },
  });
  if (contracts.length === 0) return false;
  if (contracts.some((row) => row.hospitalId === user.id)) return true;
  const months = [...new Set(contracts.map((row) => row.month))];
  for (const month of months) {
    const visible = await findHospitalContract({ id: user.id, hospitalName: user.hospitalName ?? null }, month);
    if (visible && (visible.sourcePdf === name || visible.signedPdf === name || visible.signatureFile === name)) return true;
  }
  return false;
}

export async function canReadFile(user: Reader, name: string) {
  if (user.role === "company" || user.role === "admin") return true;
  const url = urlOf(name);
  if (user.role === "operator") {
    const [owned, batch, summary, check, report] = await Promise.all([
      prisma.storedFile.findUnique({ where: { name } }),
      prisma.fillingBatch.findFirst({ where: { operatorId: user.id, OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.shiftSummary.findFirst({ where: { operatorId: user.id, OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.machineCheck.findFirst({ where: { operatorId: user.id, OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.machineReport.findFirst({
        where: {
          operatorId: user.id,
          OR: [
            { compressorPhotoName: name },
            { compressorPhotoUrl: url },
            { generatorPhotoName: name },
            { generatorPhotoUrl: url },
            { fillerPhotoName: name },
            { fillerPhotoUrl: url },
            { meterPhotoName: name },
            { meterPhotoUrl: url },
          ],
        },
      }),
    ]);
    return owned?.ownerId === user.id || Boolean(batch || summary || check || report);
  }
  if (user.role === "hospital_management") {
    const [batch, summary, check, contract, recap] = await Promise.all([
      prisma.fillingBatch.findFirst({ where: { OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.shiftSummary.findFirst({ where: { OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.machineCheck.findFirst({ where: { OR: [{ photoName: name }, { photoUrl: url }] } }),
      hospitalCanReadContract(user, name),
      prisma.monthValidation.findFirst({
        where: { recapPdf: name, recapSentAt: { not: null } },
      }),
    ]);
    return Boolean(batch || summary || check || contract || recap);
  }
  return false;
}
