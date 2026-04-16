import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.notifications.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.notifications.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.notifications.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.notifications.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.notifications.delete({ where: { id } });
  }
}
