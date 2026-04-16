import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class LikesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.likes.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.likes.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.likes.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.likes.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.likes.delete({ where: { id } });
  }
}
