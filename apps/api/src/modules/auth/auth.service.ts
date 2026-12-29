import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { PasswordService } from './password.service.js';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Verifica um hash mesmo sem usuário, para o tempo de resposta ser parecido
    this.dummyHash ??= this.passwords.hash('usuario-inexistente');
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const valid = await this.passwords.verify(hash, password);

    const locked = !!user?.lockedUntil && user.lockedUntil > new Date();
    if (!user || user.deletedAt || locked) this.fail();

    if (!valid) {
      const updated = await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: { increment: 1 } },
      });

      if (updated.failedLogins >= MAX_ATTEMPTS) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedLogins: 0,
            lockedUntil: new Date(Date.now() + LOCK_MS),
          },
        });
      }

      this.fail();
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null },
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  private fail(): never {
    throw new UnauthorizedException('E-mail ou senha inválidos.');
  }
}