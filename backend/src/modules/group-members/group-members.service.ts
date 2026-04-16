import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class GroupMembersService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.group_members.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.group_members.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.group_members.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.group_members.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.group_members.delete({ where: { id } });
  }
}
