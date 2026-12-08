import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ChatService } from './chat.service';

describe('ChatService security & deduplication', () => {
  const mockPrisma: any = {
    conversations: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    conversation_participants: {
      findUnique: jest.fn(),
    },
    users: {
      findMany: jest.fn(),
    },
    blocked_users: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    messages: {
      findMany: jest.fn(),
      groupBy: jest.fn(),
      create: jest.fn(),
    },
  };

  let service: ChatService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ChatService(mockPrisma);
  });

  it('throws ForbiddenException when non-participant tries to read messages (IDOR protection)', async () => {
    mockPrisma.conversations.findUnique.mockResolvedValue({ id: 'conv-1' });
    mockPrisma.conversation_participants.findUnique.mockResolvedValue(null);

    await expect(service.getMessages('conv-1', 'intruder-user')).rejects.toThrow(
      ForbiddenException,
    );
    expect(mockPrisma.messages.findMany).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when conversation does not exist', async () => {
    mockPrisma.conversations.findUnique.mockResolvedValue(null);

    await expect(service.saveMessage('missing-conv', 'user-1', 'hello')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('blocks creating a conversation with a blocked user', async () => {
    mockPrisma.users.findMany.mockResolvedValue([{ id: 'user-2' }]);
    mockPrisma.blocked_users.findFirst.mockResolvedValue({
      blocker_id: 'user-2',
      blocked_id: 'user-1',
    });

    await expect(
      service.createConversation('user-1', ['user-2'], false),
    ).rejects.toThrow(ForbiddenException);
  });

  it('deduplicates 1-on-1 conversations by participants even before replies', async () => {
    mockPrisma.users.findMany.mockResolvedValue([{ id: 'user-2' }]);
    mockPrisma.blocked_users.findFirst.mockResolvedValue(null);
    mockPrisma.conversations.findFirst.mockResolvedValue({
      id: 'existing-dm',
      is_group: false,
      title: null,
      created_at: new Date(),
      updated_at: new Date(),
      participants: [
        { users: { id: 'user-1', first_last_name: 'A', avatar_url: null, is_online: true } },
        { users: { id: 'user-2', first_last_name: 'B', avatar_url: null, is_online: false } },
      ],
      messages: [],
      _count: { messages: 0 },
    });

    const result = await service.createConversation('user-1', ['user-2'], false);
    expect(result.id).toBe('existing-dm');
    expect(mockPrisma.conversations.create).not.toHaveBeenCalled();
  });

  it('blocks sending a message in an existing 1-on-1 conversation if either user blocked the other', async () => {
    mockPrisma.conversations.findUnique
      .mockResolvedValueOnce({ id: 'conv-1' })
      .mockResolvedValueOnce({
        is_group: false,
        participants: [{ user_id: 'user-1' }, { user_id: 'user-2' }],
      });
    mockPrisma.conversation_participants.findUnique.mockResolvedValue({
      conversation_id: 'conv-1',
      user_id: 'user-1',
    });
    mockPrisma.blocked_users.findFirst.mockResolvedValue({
      blocker_id: 'user-2',
      blocked_id: 'user-1',
    });

    await expect(service.saveMessage('conv-1', 'user-1', 'still trying')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('filters out 1-on-1 conversations with blocked users in getConversations', async () => {
    mockPrisma.conversations.findMany.mockResolvedValue([
      {
        id: 'conv-blocked',
        is_group: false,
        title: null,
        created_at: new Date(),
        updated_at: new Date(),
        participants: [
          { user_id: 'user-1', users: { id: 'user-1', first_last_name: 'Me', avatar_url: null, is_online: true } },
          { user_id: 'user-2', users: { id: 'user-2', first_last_name: 'Blocked', avatar_url: null, is_online: false } },
        ],
        messages: [],
        _count: { messages: 0 },
      },
      {
        id: 'conv-allowed',
        is_group: false,
        title: null,
        created_at: new Date(),
        updated_at: new Date(),
        participants: [
          { user_id: 'user-1', users: { id: 'user-1', first_last_name: 'Me', avatar_url: null, is_online: true } },
          { user_id: 'user-3', users: { id: 'user-3', first_last_name: 'Friend', avatar_url: null, is_online: true } },
        ],
        messages: [],
        _count: { messages: 0 },
      },
    ]);
    mockPrisma.blocked_users.findMany.mockResolvedValue([
      { blocker_id: 'user-1', blocked_id: 'user-2' },
    ]);
    mockPrisma.messages.groupBy.mockResolvedValue([]);

    const result = await service.getConversations('user-1');
    expect(result.map((c) => c.id)).toEqual(['conv-allowed']);
  });

  it('updates disappearing timer for participants and normalizes 0 to null', async () => {
    mockPrisma.conversations.findUnique.mockResolvedValue({ id: 'conv-1' });
    mockPrisma.conversation_participants.findUnique.mockResolvedValue({
      conversation_id: 'conv-1',
      user_id: 'user-1',
    });
    mockPrisma.conversations.update.mockResolvedValue({
      id: 'conv-1',
      disappearing_after_seconds: 86400,
    });

    const onRes = await service.setDisappearingTimer('conv-1', 'user-1', 86400);
    expect(onRes.disappearing_after_seconds).toBe(86400);

    const offRes = await service.setDisappearingTimer('conv-1', 'user-1', 0);
    expect(offRes.disappearing_after_seconds).toBeNull();
  });
});
