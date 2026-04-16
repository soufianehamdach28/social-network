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
    // Check if email already exists
    const existingUser = await this.prisma.users.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(dto.password, salt);

    // Create user
    const user = await this.prisma.users.create({
      data: {
        email: dto.email,
        password_hash,
        first_last_name: dto.first_last_name,
      },
    });

    // Generate JWT token
    const token = this.generateToken(user.id, user.email);

    // Store session
    await this.prisma.sessions.create({
      data: {
        user_id: user.id,
        token,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        first_last_name: user.first_last_name,
        avatar_url: user.avatar_url,
        is_private: user.is_private,
      },
      access_token: token,
    };
  }

  async login(dto: LoginDto) {
    // Find user by email
    const user = await this.prisma.users.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Update online status
    await this.prisma.users.update({
      where: { id: user.id },
      data: { is_online: true, last_seen: new Date() },
    });

    // Generate JWT token
    const token = this.generateToken(user.id, user.email);

    // Store session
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
        avatar_url: user.avatar_url,
        is_private: user.is_private,
      },
      access_token: token,
    };
  }

  async logout(userId: string, token: string) {
    // Delete session
    await this.prisma.sessions.deleteMany({
      where: { user_id: userId, token },
    });

    // Update online status
    await this.prisma.users.update({
      where: { id: userId },
      data: { is_online: false, last_seen: new Date() },
    });

    return { message: 'Logged out successfully' };
  }

  async validateUser(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        first_last_name: true,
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
