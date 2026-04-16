import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.messages.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.messages.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.messages.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.messages.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.messages.delete({ where: { id } });
  }
}
