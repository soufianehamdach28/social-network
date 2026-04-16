import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class GroupsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.groups.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.groups.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.groups.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.groups.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.groups.delete({ where: { id } });
  }
}
