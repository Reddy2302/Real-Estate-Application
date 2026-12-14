import { Prisma, PrismaClient, Role } from "../../backend/node_modules/@prisma/client/index.js";
import bcrypt from "bcryptjs";

export { Prisma, PrismaClient, Role };

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://estatehub:6882827fa8a4964165bfaf65b3379b68b6e5534212b0614a4117d6aac5a23178@127.0.0.1:15432/estate_marketplace_test";

if (!TEST_DATABASE_URL.includes("test") && !process.env.ALLOW_NON_TEST_DB) {
  throw new Error(`Refusing to run QA database helpers against non-test database: ${TEST_DATABASE_URL}`);
}

export const testPrisma = new PrismaClient({
  datasources: { db: { url: TEST_DATABASE_URL } },
});

export async function createVerifiedUser(params: {
  name: string;
  email: string;
  password: string;
  role: Role;
  phone?: string;
}) {
  const passwordHash = await bcrypt.hash(params.password, 10);
  const existing = await testPrisma.user.findUnique({ where: { email: params.email } });
  if (existing) {
    return testPrisma.user.update({
      where: { id: existing.id },
      data: {
        name: params.name,
        passwordHash,
        role: params.role,
        emailVerified: true,
        suspended: false,
        deletedAt: null,
      },
    });
  }
  return testPrisma.user.create({
    data: {
      name: params.name,
      email: params.email,
      phone: params.phone ?? null,
      passwordHash,
      role: params.role,
      emailVerified: true,
    },
  });
}

export async function cleanupTestUserByEmail(email: string) {
  await testPrisma.user.deleteMany({ where: { email } });
}
