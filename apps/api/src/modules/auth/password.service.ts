import { Injectable } from '@nestjs/common';
import { hash, verify } from 'argon2';

@Injectable()
export class PasswordService {
  hash(password: string) {
    return hash(password);
  }

  verify(passwordHash: string, password: string) {
    return verify(passwordHash, password);
  }
}