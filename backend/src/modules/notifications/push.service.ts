import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as webpush from 'web-push';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma.service';

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
  icon?: string;
  badge?: string;
}

const DEFAULT_PUSH_ICON = '/icon-192.png';
const DEFAULT_PUSH_BADGE = '/badge-96.png';

@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private publicKey = '';
  private privateKey = '';
  private configured = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.initVapid();
  }

  private initVapid() {
    const subject = process.env.VAPID_SUBJECT || 'mailto:notifications@sayplaza.com';
    let pub = process.env.VAPID_PUBLIC_KEY?.trim() || '';
    let priv = process.env.VAPID_PRIVATE_KEY?.trim() || '';

    if (!pub || !priv) {
      const keyFile = path.resolve(process.cwd(), '.vapid-keys.json');
      try {
        if (fs.existsSync(keyFile)) {
          const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
          pub = parsed.publicKey || '';
          priv = parsed.privateKey || '';
        }
      } catch {
        // Regenerate if file is unreadable
      }

      if (!pub || !priv) {
        const generated = webpush.generateVAPIDKeys();
        pub = generated.publicKey;
        priv = generated.privateKey;
        try {
          fs.writeFileSync(
            keyFile,
            JSON.stringify({ publicKey: pub, privateKey: priv }, null, 2),
            { mode: 0o600 },
          );
          this.logger.log('Generated and persisted local VAPID keys for Web Push');
        } catch (err) {
          this.logger.warn(`Could not persist .vapid-keys.json: ${(err as Error).message}`);
        }
      }
    }

    try {
      webpush.setVapidDetails(subject, pub, priv);
      this.publicKey = pub;
      this.privateKey = priv;
      this.configured = true;
      this.logger.log('Web Push (VAPID) initialized');
    } catch (err) {
      this.logger.error(`Failed to initialize Web Push VAPID: ${(err as Error).message}`);
    }
  }

  getPublicKey(): { public_key: string; enabled: boolean } {
    if (!this.configured) this.initVapid();
    return {
      public_key: this.publicKey,
      enabled: this.configured && Boolean(this.publicKey),
    };
  }

  async subscribe(
    userId: string,
    endpoint: string,
    p256dh: string,
    auth: string,
    userAgent?: string,
  ) {
    const cleanAgent = userAgent?.slice(0, 250) || null;
    await this.prisma.push_subscriptions.upsert({
      where: { endpoint },
      create: {
        user_id: userId,
        endpoint,
        p256dh,
        auth,
        user_agent: cleanAgent,
      },
      update: {
        user_id: userId,
        p256dh,
        auth,
        user_agent: cleanAgent,
      },
    });
    const count = await this.getSubscriptionCount(userId);
    return { subscribed: true, subscribed_devices: count };
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.push_subscriptions.deleteMany({
      where: { user_id: userId, endpoint },
    });
    const count = await this.getSubscriptionCount(userId);
    return { subscribed: false, subscribed_devices: count };
  }

  async getSubscriptionCount(userId: string): Promise<number> {
    return this.prisma.push_subscriptions.count({
      where: { user_id: userId },
    });
  }

  async sendToUser(userId: string, payload: PushPayload): Promise<{ sent: number; removed: number }> {
    if (!this.configured) this.initVapid();
    if (!this.configured) return { sent: 0, removed: 0 };

    const subscriptions = await this.prisma.push_subscriptions.findMany({
      where: { user_id: userId },
    });
    if (subscriptions.length === 0) return { sent: 0, removed: 0 };

    const serialized = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/',
      tag: payload.tag || 'sayplaza-general',
      icon: payload.icon?.trim() || DEFAULT_PUSH_ICON,
      badge: payload.badge?.trim() || DEFAULT_PUSH_BADGE,
    });

    let sent = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            serialized,
            { TTL: 60 * 60 },
          );
          sent += 1;
        } catch (err: any) {
          const statusCode = err?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          } else {
            this.logger.warn(
              `Web Push delivery failed for user ${userId} (${statusCode || 'err'}): ${err?.message || 'unknown'}`,
            );
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await this.prisma.push_subscriptions.deleteMany({
        where: { id: { in: staleIds } },
      });
    }

    return { sent, removed: staleIds.length };
  }

  /**
   * Format raw chat content (including [reply:...], [media:...], and [post:...]) into human push text
   */
  formatChatPushBody(content: string): string {
    const raw = (content || '').trim();
    if (/^\[e2ee:v\d+:/i.test(raw)) {
      return 'Encrypted message';
    }
    const trimmed = raw.replace(/^\[reply:[^\]]+\]\n?/i, '').trim();
    if (/^\[post:[^\]]+\]/i.test(trimmed)) {
      const note = trimmed.replace(/^\[post:[^\]]+\]\n?/i, '').trim();
      return note ? `Shared a post · ${note.slice(0, 120)}` : 'Shared a post with you';
    }
    if (/^\[media:[^\]]+\]/i.test(trimmed)) {
      const isGif = /\.gif(\?|\])/i.test(trimmed);
      const caption = trimmed.replace(/^\[media:[^\]]+\]\n?/i, '').trim();
      const label = isGif ? 'Sent a GIF' : 'Sent a photo';
      return caption ? `${label} · ${caption.slice(0, 120)}` : label;
    }
    return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
  }

  /**
   * Dispatch a Web Push notification for a new direct message to all eligible recipients
   */
  async notifyMessageRecipients(
    conversationId: string,
    senderId: string,
    senderName: string,
    content: string,
    participantIds: string[],
    senderAvatar?: string | null,
  ): Promise<void> {
    const recipientIds = participantIds.filter((id) => id && id !== senderId);
    if (recipientIds.length === 0) return;

    const body = this.formatChatPushBody(content);
    const icon = senderAvatar?.trim() || DEFAULT_PUSH_ICON;
    const title = senderName || 'New message';

    await Promise.all(
      recipientIds.map(async (recipientId) => {
        try {
          const [prefs, muted, blocked] = await Promise.all([
            this.prisma.notification_preferences.findUnique({
              where: { user_id: recipientId },
              select: { messages: true },
            }),
            this.prisma.muted_users.findUnique({
              where: {
                user_id_muted_id: { user_id: recipientId, muted_id: senderId },
              },
            }),
            this.prisma.blocked_users.findFirst({
              where: {
                OR: [
                  { blocker_id: recipientId, blocked_id: senderId },
                  { blocker_id: senderId, blocked_id: recipientId },
                ],
              },
            }),
          ]);

          if (muted || blocked || prefs?.messages === false) return;

          await this.sendToUser(recipientId, {
            title,
            body,
            url: `/messages/t/${encodeURIComponent(conversationId)}`,
            tag: `chat-${conversationId}`,
            icon,
            badge: DEFAULT_PUSH_BADGE,
          });
        } catch (err) {
          this.logger.warn(
            `Message push check failed for ${recipientId}: ${(err as Error).message}`,
          );
        }
      }),
    );
  }
}
