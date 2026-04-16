import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class EventResponsesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.event_responses.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.event_responses.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.event_responses.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.event_responses.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.event_responses.delete({ where: { id } });
  }
}
