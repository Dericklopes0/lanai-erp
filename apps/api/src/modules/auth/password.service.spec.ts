import { describe, expect, it } from 'vitest';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('aceita a senha correta e rejeita a errada', async () => {
    const hashed = await service.hash('senha-de-teste-123');

    expect(hashed).not.toContain('senha-de-teste-123');
    expect(await service.verify(hashed, 'senha-de-teste-123')).toBe(true);
    expect(await service.verify(hashed, 'outra-senha')).toBe(false);
  });
});