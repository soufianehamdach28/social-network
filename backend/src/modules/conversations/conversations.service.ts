import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class ConversationsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.conversations.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.conversations.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.conversations.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.conversations.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.conversations.delete({ where: { id } });
  }
}
