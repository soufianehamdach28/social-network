import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.posts.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.posts.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.posts.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.posts.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.posts.delete({ where: { id } });
  }
}
