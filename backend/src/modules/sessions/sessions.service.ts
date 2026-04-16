import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class SessionsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.sessions.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.sessions.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.sessions.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.sessions.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.sessions.delete({ where: { id } });
  }
}
