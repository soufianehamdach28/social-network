import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class FollowRequestsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.follow_requests.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.follow_requests.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.follow_requests.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.follow_requests.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.follow_requests.delete({ where: { id } });
  }
}
