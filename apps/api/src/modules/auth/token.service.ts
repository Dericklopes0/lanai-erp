import { createHash, randomBytes } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../database/prisma.service.js';

export const ACCESS_MS = 15 * 60 * 1000;
export const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async issue(user: { id: string; role: string }) {
    const refreshToken = randomBytes(48).toString('base64url');

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: digest(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_MS),
      },
    });

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  async rotate(refreshToken: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: {
        tokenHash: digest(refreshToken),
      },
      include: {
        user: true,
      },
    });

    if (!stored || stored.expiresAt <= new Date() || stored.user.deletedAt) {
      throw new UnauthorizedException('Sessão inválida.');
    }

    const { count } = await this.prisma.refreshToken.updateMany({
      where: {
        id: stored.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (count === 0) {
      await this.prisma.refreshToken.updateMany({
        where: {
          userId: stored.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw new UnauthorizedException('Sessão inválida.');
    }

    return this.issue(stored.user);
  }

  async revoke(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash: digest(refreshToken),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}