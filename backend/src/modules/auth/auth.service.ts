import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.users.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(dto.password, salt);

    const user = await this.prisma.users.create({
      data: {
        email,
        password_hash,
        first_last_name: dto.first_last_name.trim(),
      },
    });

    const token = this.generateToken(user.id, user.email);

    await this.prisma.sessions.create({
      data: {
        user_id: user.id,
        token,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        first_last_name: user.first_last_name,
        bio: user.bio,
        avatar_url: user.avatar_url,
        is_private: user.is_private,
      },
      access_token: token,
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.users.findUnique({
      where: { email },
    });

    if (!user || (user.deleted_at && !user.deactivated_at)) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const wasDeactivated = Boolean(user.deactivated_at);

    await this.prisma.users.update({
      where: { id: user.id },
      data: {
        is_online: true,
        last_seen: new Date(),
        ...(wasDeactivated ? { deleted_at: null, deactivated_at: null } : {}),
      },
    });

    const token = this.generateToken(user.id, user.email);

    await this.prisma.sessions.create({
      data: {
        user_id: user.id,
        token,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        first_last_name: user.first_last_name,
        bio: user.bio,
        avatar_url: user.avatar_url,
        is_private: user.is_private,
      },
      access_token: token,
      reactivated: wasDeactivated,
    };
  }

  async logout(userId: string, token: string) {
    await this.prisma.sessions.deleteMany({
      where: { user_id: userId, token },
    });

    await this.prisma.users.updateMany({
      where: { id: userId, deleted_at: null },
      data: { is_online: false, last_seen: new Date() },
    });

    return { message: 'Logged out successfully' };
  }

  async logoutAll(userId: string) {
    const result = await this.prisma.sessions.deleteMany({
      where: { user_id: userId },
    });

    await this.prisma.users.updateMany({
      where: { id: userId, deleted_at: null },
      data: { is_online: false, last_seen: new Date() },
    });

    return { message: 'Signed out of all devices', sessions_revoked: result.count };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.users.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true, password_hash: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(newPassword, salt);

    await this.prisma.users.update({
      where: { id: userId },
      data: { password_hash },
    });

    return { message: 'Password updated successfully' };
  }

  async validateUser(userId: string) {
    const user = await this.prisma.users.findFirst({
      where: { id: userId, deleted_at: null },
      select: {
        id: true,
        email: true,
        first_last_name: true,
        bio: true,
        avatar_url: true,
        is_private: true,
        is_online: true,
        created_at: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  private generateToken(userId: string, email: string): string {
    return this.jwtService.sign({ sub: userId, email });
  }
}
