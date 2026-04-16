import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class CommentsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.comments.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.comments.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.comments.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.comments.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.comments.delete({ where: { id } });
  }
}
