import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class BlockedUsersService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.blocked_users.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.blocked_users.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.blocked_users.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.blocked_users.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.blocked_users.delete({ where: { id } });
  }
}
