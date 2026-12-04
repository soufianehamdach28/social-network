import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ChatService } from './chat.service';

describe('ChatService security & deduplication', () => {
  const mockPrisma: any = {
    conversations: {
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
    },
    messages: {
      findMany: jest.fn(),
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
});
