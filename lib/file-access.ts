import { prisma } from "./prisma";

type Reader = { id: string; role: string };

function urlOf(name: string) {
  return `/api/files/${name}`;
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
    const [batch, summary, check, contract] = await Promise.all([
      prisma.fillingBatch.findFirst({ where: { OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.shiftSummary.findFirst({ where: { OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.machineCheck.findFirst({ where: { OR: [{ photoName: name }, { photoUrl: url }] } }),
      prisma.supplyContract.findFirst({
        where: {
          hospitalId: user.id,
          OR: [{ signatureFile: name }, { sourcePdf: name }, { signedPdf: name }],
        },
      }),
    ]);
    return Boolean(batch || summary || check || contract);
  }
  return false;
}
