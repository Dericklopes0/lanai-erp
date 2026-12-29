import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { PasswordService } from '../modules/auth/password.service.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password || password.length < 12) {
  throw new Error('Defina ADMIN_EMAIL e ADMIN_PASSWORD (12+ caracteres).');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const passwordHash = await new PasswordService().hash(password);

await prisma.user.upsert({
  where: { email },
  update: {
    passwordHash,
    failedLogins: 0,
    lockedUntil: null,
  },
  create: {
    name: 'Administrador',
    email,
    passwordHash,
    role: 'ADMIN',
  },
});

await prisma.$disconnect();

console.log('Administrador pronto.');