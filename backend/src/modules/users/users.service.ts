import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.users.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.users.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.users.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.users.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.users.delete({ where: { id } });
  }
}
