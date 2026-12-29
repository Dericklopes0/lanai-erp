import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { PasswordService } from './password.service.js';

describe('AuthService', () => {
  const findUnique = vi.fn();
  const update = vi.fn();
  const verify = vi.fn();

  const service = new AuthService(
    { user: { findUnique, update } } as unknown as PrismaService,
    {
      hash: vi.fn().mockResolvedValue('hash'),
      verify,
    } as unknown as PasswordService,
  );

  const user = {
    id: '1',
    name: 'Admin',
    email: 'admin@lanai.local',
    role: 'ADMIN',
    passwordHash: 'hash',
    deletedAt: null,
    lockedUntil: null,
  };

  const login = () => service.login(user.email, 'qualquer-senha');

  beforeEach(() => {
    vi.resetAllMocks();
    findUnique.mockResolvedValue(user);
  });

  it('bloqueia a conta na quinta senha errada', async () => {
    verify.mockResolvedValue(false);
    update.mockResolvedValue({ failedLogins: 5 });

    await expect(login()).rejects.toThrow('E-mail ou senha inválidos.');

    expect(update).toHaveBeenLastCalledWith({
      where: { id: '1' },
      data: { failedLogins: 0, lockedUntil: expect.any(Date) as Date },
    });
  });

  it('recusa conta bloqueada mesmo com a senha certa', async () => {
    findUnique.mockResolvedValue({
      ...user,
      lockedUntil: new Date(Date.now() + 60_000),
    });
    verify.mockResolvedValue(true);

    await expect(login()).rejects.toThrow('E-mail ou senha inválidos.');
    expect(update).not.toHaveBeenCalled();
  });

  it('zera as tentativas no login correto', async () => {
    verify.mockResolvedValue(true);

    await expect(login()).resolves.toMatchObject({ id: '1' });
    expect(update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { failedLogins: 0, lockedUntil: null },
    });
  });
});