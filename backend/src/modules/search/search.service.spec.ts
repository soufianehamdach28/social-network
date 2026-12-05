import { SearchService } from './search.service';

describe('SearchService multi-signal ranking', () => {
  const mockPrisma = {
    blocked_users: { findMany: jest.fn() },
    follows: {
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    group_members: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
    users: { findMany: jest.fn() },
    posts: { findMany: jest.fn() },
    groups: { findMany: jest.fn() },
    hashtags: { findMany: jest.fn() },
    events: { findMany: jest.fn() },
    likes: { findMany: jest.fn() },
    saved_posts: { findMany: jest.fn() },
  };

  let service: SearchService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SearchService(mockPrisma as any);
    mockPrisma.blocked_users.findMany.mockResolvedValue([]);
    mockPrisma.follows.findMany.mockResolvedValue([]);
    mockPrisma.follows.groupBy.mockResolvedValue([]);
    mockPrisma.group_members.findMany.mockResolvedValue([]);
    mockPrisma.$queryRaw.mockRejectedValue(new Error('use fallback in unit test'));
  });

  it('ranks followed & prefix-matched users above lower-signal matches', async () => {
    mockPrisma.follows.findMany
      .mockResolvedValueOnce([{ following_id: 'u-followed' }]) // outbound following
      .mockResolvedValueOnce([]); // inbound followers

    mockPrisma.users.findMany.mockResolvedValue([
      {
        id: 'u-sub',
        first_last_name: 'Amaya Rivera',
        avatar_url: null,
        bio: '',
        is_private: false,
        _count: { follows_follows_following_idTousers: 10 },
      },
      {
        id: 'u-followed',
        first_last_name: 'Maya Lin',
        avatar_url: null,
        bio: '',
        is_private: false,
        _count: { follows_follows_following_idTousers: 12 },
      },
      {
        id: 'u-stranger',
        first_last_name: 'Maya Chen',
        avatar_url: null,
        bio: '',
        is_private: false,
        _count: { follows_follows_following_idTousers: 12 },
      },
    ]);

    const res: any = await service.search('maya', 'users', 'me');
    expect(res.users.map((u: any) => u.id)).toEqual([
      'u-followed',
      'u-stranger',
      'u-sub',
    ]);
    expect(res.users[0].is_following).toBe(true);
  });

  it('returns empty structure for blank query', async () => {
    const res = await service.search('   ', 'all', 'me');
    expect(res).toEqual({
      users: [],
      posts: [],
      groups: [],
      events: [],
      hashtags: [],
    });
  });

  it('returns trending hashtags & suggested users when suggest query is empty', async () => {
    mockPrisma.hashtags.findMany.mockResolvedValue([
      { id: 'h1', name: 'design', usage_count: 14 },
    ]);
    mockPrisma.users.findMany.mockResolvedValue([
      {
        id: 'u1',
        first_last_name: 'Maya Lin',
        avatar_url: null,
        bio: 'Designer',
        is_private: false,
        _count: { follows_follows_following_idTousers: 50 },
      },
    ]);

    const res = await service.suggest('', 'me');
    expect(res.hashtags).toHaveLength(1);
    expect(res.users).toHaveLength(1);
    expect(res.users[0].first_last_name).toBe('Maya Lin');
  });
});
