import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class FollowRequestsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue('feed-updates') private feedQueue: Queue,
  ) {}

  /**
   * GET /follow-requests/incoming — list pending incoming follow requests
   */
  async getIncoming(currentUserId: string) {
    const requests = await this.prisma.follow_requests.findMany({
      where: {
        following_id: currentUserId,
        status: 'pending',
      },
      orderBy: { created_at: 'desc' },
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

  /**
   * GET /follow-requests/outgoing — list pending outgoing follow requests
   */
  async getOutgoing(currentUserId: string) {
    const requests = await this.prisma.follow_requests.findMany({
      where: {
        follower_id: currentUserId,
        status: 'pending',
      },
      orderBy: { created_at: 'desc' },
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

  /**
   * PATCH /follow-requests/:id/accept — accept a follow request
   */
  async accept(requestId: string, currentUserId: string) {
    const request = await this.prisma.follow_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Follow request not found');
    if (request.following_id !== currentUserId) {
      throw new ForbiddenException('You can only accept requests sent to you');
    }

    // Create the actual follow relationship
    await this.prisma.follows.create({
      data: {
        follower_id: request.follower_id!,
        following_id: request.following_id!,
      },
    });

    // Update request status
    await this.prisma.follow_requests.update({
      where: { id: requestId },
      data: { status: 'accepted' },
    });

    // 🔔 Notify the requester that their request was accepted
    await this.notifications.send(request.follower_id!, 'follow_accepted', currentUserId, currentUserId);

    await this.feedQueue.add('feed-update', {
      userId: request.follower_id!,
      action: 'follow',
    });

    return { message: 'Follow request accepted' };
  }

  /**
   * PATCH /follow-requests/:id/decline — decline a follow request
   */
  async decline(requestId: string, currentUserId: string) {
    const request = await this.prisma.follow_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Follow request not found');
    if (request.following_id !== currentUserId) {
      throw new ForbiddenException('You can only decline requests sent to you');
    }

    await this.prisma.follow_requests.update({
      where: { id: requestId },
      data: { status: 'declined' },
    });

    return { message: 'Follow request declined' };
  }

  /**
   * DELETE /follow-requests/:id — cancel an outgoing follow request
   */
  async cancel(requestId: string, currentUserId: string) {
    const request = await this.prisma.follow_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Follow request not found');
    if (request.follower_id !== currentUserId) {
      throw new ForbiddenException('You can only cancel your own requests');
    }

    await this.prisma.follow_requests.delete({
      where: { id: requestId },
    });

    return { message: 'Follow request cancelled' };
  }
}
