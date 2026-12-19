import { z } from "zod";
import { isWorkDate } from "./dates";

export const contractMonth = z.string().refine((value) => isWorkDate(`${value}-01`));

export function contractKey(hospitalId: string, month: string) {
  return { hospitalId_month: { hospitalId, month } };
}
