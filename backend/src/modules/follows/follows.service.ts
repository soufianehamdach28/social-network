import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class FollowsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.follows.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.follows.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.follows.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.follows.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.follows.delete({ where: { id } });
  }
}
