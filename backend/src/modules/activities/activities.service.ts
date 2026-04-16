import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class ActivitiesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.activities.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.activities.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.activities.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.activities.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.activities.delete({ where: { id } });
  }
}
