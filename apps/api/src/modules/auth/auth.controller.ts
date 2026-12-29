import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { ACCESS_MS, REFRESH_MS, TokenService } from './token.service.js';

const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
  ) {}

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.login(dto.email, dto.password);
    this.setCookies(res, await this.tokens.issue(user));
    return user;
  }

  @Post('refresh')
  @HttpCode(204)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.readRefresh(req);
    if (!token) throw new UnauthorizedException('Sessão inválida.');
    this.setCookies(res, await this.tokens.rotate(token));
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.readRefresh(req);
    if (token) await this.tokens.revoke(token);
    res.clearCookie('access_token', cookie);
    res.clearCookie('refresh_token', cookie);
  }

  private readRefresh(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, string> | undefined;
    return cookies?.refresh_token;
  }

  private setCookies(
    res: Response,
    tokens: { accessToken: string; refreshToken: string },
  ) {
    res.cookie('access_token', tokens.accessToken, {
      ...cookie,
      maxAge: ACCESS_MS,
    });

    res.cookie('refresh_token', tokens.refreshToken, {
      ...cookie,
      maxAge: REFRESH_MS,
    });
  }
}