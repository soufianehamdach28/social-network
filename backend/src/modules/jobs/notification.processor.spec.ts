import { NotificationProcessor } from './notification.processor';

describe('NotificationProcessor preference & block enforcement', () => {
  const mockPrisma: any = {
    muted_users: { findUnique: jest.fn() },
    blocked_users: { findFirst: jest.fn() },
    notification_preferences: { findUnique: jest.fn() },
    notifications: { create: jest.fn() },
  };
  const mockGateway: any = {
    sendToUser: jest.fn(),
  };

  let processor: NotificationProcessor;

  beforeEach(() => {
    jest.clearAllMocks();
    processor = new NotificationProcessor(mockPrisma, mockGateway);
  });

  it('skips notification when singular type "like" is opted out via plural "likes" preference', async () => {
    mockPrisma.muted_users.findUnique.mockResolvedValue(null);
    mockPrisma.blocked_users.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.findUnique.mockResolvedValue({
      user_id: 'u1',
      likes: false,
      comments: true,
      follows: true,
      messages: true,
      group_activity: true,
    });

    await processor.process({
      id: 'job-1',
      data: { userId: 'u1', actorId: 'u2', type: 'like', referenceId: 'post-1' },
    } as any);

    expect(mockPrisma.notifications.create).not.toHaveBeenCalled();
    expect(mockGateway.sendToUser).not.toHaveBeenCalled();
  });

  it('skips notification when actor is blocked', async () => {
    mockPrisma.muted_users.findUnique.mockResolvedValue(null);
    mockPrisma.blocked_users.findFirst.mockResolvedValue({ blocker_id: 'u1', blocked_id: 'u2' });

    await processor.process({
      id: 'job-2',
      data: { userId: 'u1', actorId: 'u2', type: 'comment', referenceId: 'post-1' },
    } as any);

    expect(mockPrisma.notifications.create).not.toHaveBeenCalled();
    expect(mockGateway.sendToUser).not.toHaveBeenCalled();
  });

  it('creates and pushes notification with actor details when allowed', async () => {
    mockPrisma.muted_users.findUnique.mockResolvedValue(null);
    mockPrisma.blocked_users.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.findUnique.mockResolvedValue({
      user_id: 'u1',
      follows: true,
    });
    const created = {
      id: 'notif-1',
      user_id: 'u1',
      actor_id: 'u2',
      type: 'follow_request',
      actor: { id: 'u2', first_last_name: 'Alice', avatar_url: null },
    };
    mockPrisma.notifications.create.mockResolvedValue(created);

    await processor.process({
      id: 'job-3',
      data: { userId: 'u1', actorId: 'u2', type: 'follow_request', referenceId: 'u2' },
    } as any);

    expect(mockPrisma.notifications.create).toHaveBeenCalledTimes(1);
    expect(mockGateway.sendToUser).toHaveBeenCalledWith('u1', created);
  });
});
