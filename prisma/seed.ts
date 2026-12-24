import { PrismaClient } from "@prisma/client";
import { seedDemoData } from "./seed-data";

const prisma = new PrismaClient();
seedDemoData(prisma)
  .then(({ variants, customers, orders }) => {
    console.log(`Created ${variants} variants, ${customers} customers, and ${orders} orders.`);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
