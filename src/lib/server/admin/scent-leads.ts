import "server-only";
import { buildEmailList, type EmailListEntry } from "@/lib/domain/scent-leads";
import { prisma } from "../db";
import { getCustomerDirectory } from "./customers";

export async function getEmailList(): Promise<EmailListEntry[]> {
  const [leads, customers] = await Promise.all([prisma.scentLead.findMany(), getCustomerDirectory()]);
  return buildEmailList(leads, customers);
}
