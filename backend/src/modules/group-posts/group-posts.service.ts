import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class GroupPostsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.group_posts.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.group_posts.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.group_posts.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.group_posts.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.group_posts.delete({ where: { id } });
  }
}
