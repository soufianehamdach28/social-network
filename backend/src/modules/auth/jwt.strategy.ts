import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { PrismaService } from '../../prisma.service';
import { JwtUser } from '../../common/interfaces/jwt-user.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!, // AuthModule.registerAsync throws at boot if absent
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: { sub: string; email: string }): Promise<JwtUser> {
    const token = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
    if (!token) {
      throw new UnauthorizedException('Missing authentication token');
    }

    const [user, activeSession] = await Promise.all([
      this.prisma.users.findFirst({
        where: { id: payload.sub, deleted_at: null },
        select: { id: true, email: true },
      }),
      this.prisma.sessions.findFirst({
        where: {
          user_id: payload.sub,
          token,
          expires_at: { gt: new Date() },
        },
        select: { id: true },
      }),
    ]);

    if (!user || !activeSession) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    return { id: user.id, email: user.email };
  }
}
