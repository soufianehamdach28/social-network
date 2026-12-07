import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CacheService } from '../cache/cache.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class FollowRequestsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue('feed-updates') private feedQueue: Queue,
    @Optional() private cache?: CacheService,
  ) {}

  async getIncoming(currentUserId: string) {
    const requests = await this.prisma.follow_requests.findMany({
      where: {
        following_id: currentUserId,
        status: 'pending',
      },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        users_follow_requests_follower_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
          },
        },
      },
    });

    return requests.map((r) => ({
      request_id: r.id,
      created_at: r.created_at,
      user: r.users_follow_requests_follower_idTousers,
    }));
  }

  async getOutgoing(currentUserId: string) {
    const requests = await this.prisma.follow_requests.findMany({
      where: {
        follower_id: currentUserId,
        status: 'pending',
      },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        users_follow_requests_following_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
          },
        },
      },
    });

    return requests.map((r) => ({
      request_id: r.id,
      created_at: r.created_at,
      user: r.users_follow_requests_following_idTousers,
    }));
  }

  async accept(requestId: string, currentUserId: string) {
    const request = await this.prisma.follow_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Follow request not found');
    if (request.following_id !== currentUserId) {
      throw new ForbiddenException('You can only accept requests sent to you');
    }
    if (request.status !== 'pending') {
      throw new ConflictException(`Follow request is already ${request.status}`);
    }

    const blocked = await this.prisma.blocked_users.findFirst({
      where: {
        OR: [
          { blocker_id: currentUserId, blocked_id: request.follower_id! },
          { blocker_id: request.follower_id!, blocked_id: currentUserId },
        ],
      },
    });
    if (blocked) {
      throw new ForbiddenException('Cannot accept follow request from a blocked user');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.follows.upsert({
        where: {
          follower_id_following_id: {
            follower_id: request.follower_id!,
            following_id: request.following_id!,
          },
        },
        create: {
          follower_id: request.follower_id!,
          following_id: request.following_id!,
        },
        update: {},
      });

      await tx.follow_requests.update({
        where: { id: requestId },
        data: { status: 'accepted' },
      });
    });

    await this.notifications.send(
      request.follower_id!,
      'follow_accepted',
      currentUserId,
      currentUserId,
    );

    await this.cache?.invalidateMany([
      `feed:${request.follower_id!}:*`,
      `discover:${request.follower_id!}:*`,
      `profile:${request.follower_id!}:*`,
      `profile:${currentUserId}:*`,
      `user-posts:${currentUserId}:v:${request.follower_id!}`,
      `search:suggest:${request.follower_id!}:*`,
    ]);

    await this.feedQueue.add('feed-update', {
      userId: request.follower_id!,
      action: 'follow',
    });

    return { message: 'Follow request accepted' };
  }

  async decline(requestId: string, currentUserId: string) {
    const request = await this.prisma.follow_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Follow request not found');
    if (request.following_id !== currentUserId) {
      throw new ForbiddenException('You can only decline requests sent to you');
    }
    if (request.status !== 'pending') {
      throw new ConflictException(`Follow request is already ${request.status}`);
    }

    await this.prisma.follow_requests.update({
      where: { id: requestId },
      data: { status: 'rejected' },
    });

    if (request.follower_id) {
      await this.cache?.del(`profile:${currentUserId}:v:${request.follower_id}`);
    }

    return { message: 'Follow request declined' };
  }

  async cancel(requestId: string, currentUserId: string) {
    const request = await this.prisma.follow_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Follow request not found');
    if (request.follower_id !== currentUserId) {
      throw new ForbiddenException('You can only cancel your own requests');
    }
    if (request.status !== 'pending') {
      throw new ConflictException(`Cannot cancel a ${request.status} follow request`);
    }

    await this.prisma.follow_requests.delete({
      where: { id: requestId },
    });

    return { message: 'Follow request cancelled' };
  }
}
