import type { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { TokenService } from './token.service.js';

describe('TokenService', () => {
  const create = vi.fn();
  const findUnique = vi.fn();
  const updateMany = vi.fn();

  const service = new TokenService(
    {
      refreshToken: { create, findUnique, updateMany },
    } as unknown as PrismaService,
    {
      signAsync: vi.fn().mockResolvedValue('jwt'),
    } as unknown as JwtService,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'u1', role: 'ADMIN', deletedAt: null },
    });
  });

  it('troca um refresh token válido', async () => {
    updateMany.mockResolvedValue({ count: 1 });

    await expect(service.rotate('abc')).resolves.toHaveProperty('refreshToken');
    expect(create).toHaveBeenCalledOnce();
  });

  it('encerra as sessões quando o token é reutilizado', async () => {
    updateMany.mockResolvedValue({ count: 0 });

    await expect(service.rotate('abc')).rejects.toThrow('Sessão inválida.');
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(create).not.toHaveBeenCalled();
  });
});