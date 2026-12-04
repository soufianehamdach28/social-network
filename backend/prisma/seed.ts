import {
  PrismaClient,
  Prisma,
  users as UserModel,
  posts as PostModel,
  stories as StoryModel,
  groups as GroupModel,
} from '@prisma/client';
import { faker } from '@faker-js/faker';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

function pickUniquePairs(
  ids: string[],
  count: number,
  excludeKeys = new Set<string>(),
): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  const seen = new Set<string>(excludeKeys);
  let attempts = 0;
  const maxAttempts = count * 20;

  while (pairs.length < count && attempts < maxAttempts) {
    attempts++;
    const a = faker.helpers.arrayElement(ids);
    const b = faker.helpers.arrayElement(ids);
    if (a === b) continue;
    const key = `${a}:${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pairs.push([a, b]);
  }

  return pairs;
}

async function main() {
  faker.seed(2026);
  console.log('Clearing all 28 tables...');

  // Clear in reverse dependency order
  await prisma.activities.deleteMany();
  await prisma.reports.deleteMany();
  await prisma.notification_preferences.deleteMany();
  await prisma.notifications.deleteMany();
  await prisma.messages.deleteMany();
  await prisma.conversation_participants.deleteMany();
  await prisma.conversations.deleteMany();
  await prisma.event_responses.deleteMany();
  await prisma.events.deleteMany();
  await prisma.group_posts.deleteMany();
  await prisma.group_members.deleteMany();
  await prisma.groups.deleteMany();
  await prisma.post_hashtags.deleteMany();
  await prisma.hashtags.deleteMany();
  await prisma.media.deleteMany();
  await prisma.story_views.deleteMany();
  await prisma.stories.deleteMany();
  await prisma.saved_posts.deleteMany();
  await prisma.reactions.deleteMany();
  await prisma.likes.deleteMany();
  await prisma.comments.deleteMany();
  await prisma.posts.deleteMany();
  await prisma.muted_users.deleteMany();
  await prisma.blocked_users.deleteMany();
  await prisma.follow_requests.deleteMany();
  await prisma.follows.deleteMany();
  await prisma.sessions.deleteMany();
  await prisma.users.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Users (25 total: 1 admin, 2 moderators, 1 demo user, 21 generated users)
  console.log('Seeding users...');
  const fixedUsersData = [
    {
      email: 'admin@social.dev',
      password_hash: passwordHash,
      first_last_name: 'Admin User',
      bio: 'Platform administrator keeping the community healthy.',
      avatar_url: faker.image.avatar(),
      role: 'admin',
      is_private: false,
      is_online: true,
      is_shadow_banned: false,
      last_seen: new Date(),
    },
    {
      email: 'demo@social.dev',
      password_hash: passwordHash,
      first_last_name: 'Demo Account',
      bio: 'Full-stack developer exploring communities, photography, and coffee.',
      avatar_url: faker.image.avatar(),
      role: 'user',
      is_private: false,
      is_online: true,
      is_shadow_banned: false,
      last_seen: new Date(),
    },
    {
      email: 'mod@social.dev',
      password_hash: passwordHash,
      first_last_name: 'Maya Lin',
      bio: 'Community moderator & design enthusiast.',
      avatar_url: faker.image.avatar(),
      role: 'moderator',
      is_private: false,
      is_online: true,
      is_shadow_banned: false,
      last_seen: new Date(),
    },
  ];

  const users: UserModel[] = [];
  for (const data of fixedUsersData) {
    users.push(await prisma.users.create({ data }));
  }

  for (let i = 0; i < 22; i++) {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const isOnline = faker.datatype.boolean({ probability: 0.35 });
    users.push(
      await prisma.users.create({
        data: {
          email: faker.internet
            .email({ firstName, lastName, provider: 'example.com' })
            .toLowerCase(),
          password_hash: passwordHash,
          first_last_name: `${firstName} ${lastName}`,
          bio: faker.person.bio(),
          avatar_url: faker.image.avatar(),
          role: i === 0 ? 'moderator' : 'user',
          is_private: faker.datatype.boolean({ probability: 0.3 }),
          is_online: isOnline,
          is_shadow_banned: i === 21,
          last_seen: isOnline ? new Date() : faker.date.recent({ days: 7 }),
          created_at: faker.date.past({ years: 1 }),
        },
      }),
    );
  }

  const adminUser = users[0];
  const demoUser = users[1];
  const moderators = users.filter(
    (u) => u.role === 'admin' || u.role === 'moderator',
  );
  const userIds = users.map((u) => u.id);

  // 2. Sessions
  console.log('Seeding sessions...');
  const devices = [
    'Chrome on Linux',
    'Firefox on macOS',
    'Safari on iPhone 16',
    'Chrome on Android',
    'Edge on Windows 11',
  ];
  await prisma.sessions.createMany({
    data: users.slice(0, 15).map((u) => ({
      user_id: u.id,
      token: faker.string.alphanumeric(64),
      expires_at: faker.date.soon({ days: 7 }),
      refresh_token: faker.string.alphanumeric(64),
      refresh_expires_at: faker.date.soon({ days: 30 }),
      device_name: faker.helpers.arrayElement(devices),
      ip_address: faker.internet.ipv4(),
    })),
  });

  // 3. Follows
  console.log('Seeding follows...');
  const followKeys = new Set<string>();
  const followRows: Array<{
    follower_id: string;
    following_id: string;
    created_at: Date;
  }> = [];

  // Ensure demo & admin have active social graphs
  for (const primary of [demoUser, adminUser]) {
    for (const target of users.slice(2, 12)) {
      if (primary.id !== target.id) {
        followKeys.add(`${primary.id}:${target.id}`);
        followRows.push({
          follower_id: primary.id,
          following_id: target.id,
          created_at: faker.date.recent({ days: 60 }),
        });
      }
    }
    for (const follower of users.slice(3, 10)) {
      if (follower.id !== primary.id) {
        const key = `${follower.id}:${primary.id}`;
        if (!followKeys.has(key)) {
          followKeys.add(key);
          followRows.push({
            follower_id: follower.id,
            following_id: primary.id,
            created_at: faker.date.recent({ days: 60 }),
          });
        }
      }
    }
  }

  for (const [follower_id, following_id] of pickUniquePairs(
    userIds,
    90,
    followKeys,
  )) {
    followKeys.add(`${follower_id}:${following_id}`);
    followRows.push({
      follower_id,
      following_id,
      created_at: faker.date.recent({ days: 90 }),
    });
  }
  await prisma.follows.createMany({ data: followRows, skipDuplicates: true });

  // 4. Follow Requests
  console.log('Seeding follow_requests...');
  const privateUsers = users.filter((u) => u.is_private);
  const requestTargets = privateUsers.length > 0 ? privateUsers : users.slice(5, 10);
  const followRequestRows: Prisma.follow_requestsCreateManyInput[] = [];
  for (let i = 0; i < 18; i++) {
    const target = faker.helpers.arrayElement(requestTargets);
    const requester = faker.helpers.arrayElement(
      users.filter((u) => u.id !== target.id),
    );
    followRequestRows.push({
      follower_id: requester.id,
      following_id: target.id,
      status: faker.helpers.arrayElement(['pending', 'pending', 'accepted', 'rejected']),
      created_at: faker.date.recent({ days: 14 }),
    });
  }
  await prisma.follow_requests.createMany({ data: followRequestRows });

  // 5. Blocked Users (disjoint from follows)
  console.log('Seeding blocked_users...');
  const blockedPairs = pickUniquePairs(userIds, 10, followKeys);
  const blockedKeys = new Set(blockedPairs.map(([a, b]) => `${a}:${b}`));
  await prisma.blocked_users.createMany({
    data: blockedPairs.map(([blocker_id, blocked_id]) => ({
      blocker_id,
      blocked_id,
      created_at: faker.date.recent({ days: 30 }),
    })),
    skipDuplicates: true,
  });

  // 6. Muted Users
  console.log('Seeding muted_users...');
  const mutedPairs = pickUniquePairs(userIds, 12, blockedKeys);
  await prisma.muted_users.createMany({
    data: mutedPairs.map(([user_id, muted_id]) => ({
      user_id,
      muted_id,
      created_at: faker.date.recent({ days: 30 }),
    })),
    skipDuplicates: true,
  });

  // 7. Hashtags
  console.log('Seeding hashtags...');
  const tagNames = [
    'nextjs',
    'nestjs',
    'typescript',
    'photography',
    'travel',
    'coffee',
    'fitness',
    'music',
    'design',
    'coding',
    'food',
    'nature',
    'startup',
    'books',
    'art',
    'gaming',
    'movies',
    'wellness',
    'tech',
    'weekend',
  ];
  const hashtags = await Promise.all(
    tagNames.map((name) =>
      prisma.hashtags.create({
        data: { name, usage_count: 0 },
      }),
    ),
  );

  // 8. Posts & 9. Post Hashtags
  console.log('Seeding posts & post_hashtags...');
  const hashtagUsage = new Map<string, number>();
  const posts: PostModel[] = [];
  for (let i = 0; i < 60; i++) {
    const author =
      i < 6 ? demoUser : i < 10 ? adminUser : faker.helpers.arrayElement(users);
    const chosenTags = faker.helpers.arrayElements(hashtags, { min: 1, max: 3 });
    const tagSuffix = chosenTags.map((t) => `#${t.name}`).join(' ');
    const hasImage = faker.datatype.boolean({ probability: 0.55 });
    const createdAt = faker.date.recent({ days: 21 });

    const post = await prisma.posts.create({
      data: {
        user_id: author.id,
        content: `${faker.lorem.sentences({ min: 1, max: 3 })} ${tagSuffix}`,
        image_url: hasImage
          ? `https://picsum.photos/seed/post-${i + 1}/800/600`
          : null,
        privacy: faker.helpers.arrayElement([
          'public',
          'public',
          'public',
          'friends',
          'private',
        ]),
        likes_count: 0,
        comments_count: 0,
        reactions_count: {},
        created_at: createdAt,
      },
    });
    posts.push(post);

    await prisma.post_hashtags.createMany({
      data: chosenTags.map((tag) => {
        hashtagUsage.set(tag.id, (hashtagUsage.get(tag.id) ?? 0) + 1);
        return { post_id: post.id, hashtag_id: tag.id };
      }),
      skipDuplicates: true,
    });
  }

  for (const [hashtagId, count] of hashtagUsage.entries()) {
    await prisma.hashtags.update({
      where: { id: hashtagId },
      data: { usage_count: count },
    });
  }

  // 10. Comments (top-level + threaded replies), 11. Likes, 12. Reactions, 13. Saved Posts
  console.log('Seeding comments, likes, reactions, and saved_posts...');
  const reactionTypes = ['like', 'love', 'laugh', 'wow', 'sad'] as const;
  const allComments: Array<{ id: string; post_id: string; user_id: string }> = [];

  for (const post of posts) {
    // Likes
    const likers = faker.helpers.arrayElements(users, { min: 0, max: 12 });
    if (likers.length > 0) {
      await prisma.likes.createMany({
        data: likers.map((u) => ({
          user_id: u.id,
          post_id: post.id,
          created_at: faker.date.between({ from: post.created_at!, to: new Date() }),
        })),
        skipDuplicates: true,
      });
    }

    // Reactions
    const reactors = faker.helpers.arrayElements(users, { min: 1, max: 10 });
    const reactionCounts: Record<string, number> = {};
    await prisma.reactions.createMany({
      data: reactors.map((u) => {
        const type = faker.helpers.arrayElement([...reactionTypes]);
        reactionCounts[type] = (reactionCounts[type] ?? 0) + 1;
        return {
          user_id: u.id,
          post_id: post.id,
          type,
          created_at: faker.date.between({ from: post.created_at!, to: new Date() }),
        };
      }),
      skipDuplicates: true,
    });

    // Comments + replies
    const commenters = faker.helpers.arrayElements(users, { min: 1, max: 5 });
    let totalCommentsForPost = 0;
    for (const commenter of commenters) {
      const parentComment = await prisma.comments.create({
        data: {
          post_id: post.id,
          user_id: commenter.id,
          content: faker.lorem.sentence(),
          created_at: faker.date.between({ from: post.created_at!, to: new Date() }),
        },
      });
      allComments.push({
        id: parentComment.id,
        post_id: post.id,
        user_id: commenter.id,
      });
      totalCommentsForPost++;

      // 40% chance of 1-2 threaded replies
      if (faker.datatype.boolean({ probability: 0.4 })) {
        const repliers = faker.helpers.arrayElements(users, { min: 1, max: 2 });
        for (const replier of repliers) {
          const reply = await prisma.comments.create({
            data: {
              post_id: post.id,
              user_id: replier.id,
              parent_id: parentComment.id,
              content: faker.lorem.sentence(),
              created_at: faker.date.between({
                from: parentComment.created_at!,
                to: new Date(),
              }),
            },
          });
          allComments.push({
            id: reply.id,
            post_id: post.id,
            user_id: replier.id,
          });
          totalCommentsForPost++;
        }
      }
    }

    // Update denormalized counters on post
    await prisma.posts.update({
      where: { id: post.id },
      data: {
        likes_count: likers.length,
        comments_count: totalCommentsForPost,
        reactions_count: reactionCounts,
      },
    });
  }

  // Saved Posts
  const savedRows: Array<{ user_id: string; post_id: string; created_at: Date }> = [];
  for (const user of users.slice(0, 18)) {
    const toSave = faker.helpers.arrayElements(posts, { min: 1, max: 5 });
    for (const post of toSave) {
      savedRows.push({
        user_id: user.id,
        post_id: post.id,
        created_at: faker.date.recent({ days: 14 }),
      });
    }
  }
  await prisma.saved_posts.createMany({ data: savedRows, skipDuplicates: true });

  // 14. Stories & 15. Story Views
  console.log('Seeding stories & story_views...');
  const stories: StoryModel[] = [];
  for (let i = 0; i < 20; i++) {
    const author = faker.helpers.arrayElement(users);
    const isExpired = i >= 16; // 16 active, 4 expired
    const now = Date.now();
    const createdAt = isExpired
      ? new Date(now - 36 * 3600 * 1000)
      : new Date(now - faker.number.int({ min: 1, max: 12 }) * 3600 * 1000);
    const expiresAt = new Date(createdAt.getTime() + 24 * 3600 * 1000);
    const mediaType = faker.helpers.arrayElement(['image', 'image', 'image', 'video']);

    const story = await prisma.stories.create({
      data: {
        user_id: author.id,
        media_url:
          mediaType === 'image'
            ? `https://picsum.photos/seed/story-${i + 1}/720/1280`
            : `https://example.com/media/story-${i + 1}.mp4`,
        media_type: mediaType,
        caption: faker.datatype.boolean({ probability: 0.7 })
          ? faker.lorem.sentence({ min: 3, max: 8 })
          : null,
        expires_at: expiresAt,
        created_at: createdAt,
      },
    });
    stories.push(story);

    const viewers = faker.helpers.arrayElements(
      users.filter((u) => u.id !== author.id),
      { min: 2, max: 10 },
    );
    await prisma.story_views.createMany({
      data: viewers.map((v) => ({
        story_id: story.id,
        viewer_id: v.id,
        viewed_at: faker.date.between({ from: createdAt, to: new Date() }),
      })),
      skipDuplicates: true,
    });
  }

  // 16. Media
  console.log('Seeding media...');
  const mimeChoices = [
    { mime: 'image/jpeg', ext: 'jpg', w: 1200, h: 900 },
    { mime: 'image/png', ext: 'png', w: 1080, h: 1080 },
    { mime: 'image/webp', ext: 'webp', w: 1600, h: 900 },
    { mime: 'video/mp4', ext: 'mp4', w: 1920, h: 1080 },
  ];
  await prisma.media.createMany({
    data: Array.from({ length: 30 }).map((_, idx) => {
      const owner = faker.helpers.arrayElement(users);
      const spec = faker.helpers.arrayElement(mimeChoices);
      return {
        user_id: owner.id,
        original_url: `https://picsum.photos/seed/media-${idx + 1}/${spec.w}/${spec.h}`,
        thumbnail_url: `https://picsum.photos/seed/media-${idx + 1}/320/240`,
        mime_type: spec.mime,
        size_bytes: BigInt(faker.number.int({ min: 45_000, max: 6_500_000 })),
        width: spec.w,
        height: spec.h,
        created_at: faker.date.recent({ days: 45 }),
      };
    }),
  });

  // 17. Groups, 18. Group Members, 19. Group Posts, 20. Events, 21. Event Responses
  console.log('Seeding groups, group_members, group_posts, events, and event_responses...');
  const groupTopics = [
    'TypeScript & NestJS Builders',
    'Urban Photography Club',
    'Weekend Hikers & Outdoors',
    'Specialty Coffee Roasters',
    'Indie Game Developers',
    'Bookworms United',
    'Minimalist UI/UX Designers',
    'Remote Work & Digital Nomads',
  ];

  const groups: GroupModel[] = [];
  for (let i = 0; i < groupTopics.length; i++) {
    const creator = i === 0 ? demoUser : i === 1 ? adminUser : faker.helpers.arrayElement(users);
    const group = await prisma.groups.create({
      data: {
        creator_id: creator.id,
        title: groupTopics[i],
        description: faker.lorem.paragraph(),
        cover_url: `https://picsum.photos/seed/group-${i + 1}/1200/400`,
        created_at: faker.date.past({ years: 1 }),
      },
    });
    groups.push(group);

    // Ensure creator + demoUser are members
    const memberPool = new Set<string>([creator.id]);
    if (i < 4) memberPool.add(demoUser.id);
    for (const u of faker.helpers.arrayElements(users, { min: 5, max: 14 })) {
      memberPool.add(u.id);
    }

    const memberIds = Array.from(memberPool);
    await prisma.group_members.createMany({
      data: memberIds.map((uid) => ({
        group_id: group.id,
        user_id: uid,
        role:
          uid === creator.id
            ? 'admin'
            : faker.helpers.arrayElement(['member', 'member', 'member', 'moderator']),
        status:
          uid === creator.id || uid === demoUser.id
            ? 'joined'
            : faker.helpers.arrayElement(['joined', 'joined', 'joined', 'invited']),
        joined_at: faker.date.recent({ days: 90 }),
      })),
      skipDuplicates: true,
    });

    // Group Posts (3-5 per group)
    const postCount = faker.number.int({ min: 3, max: 5 });
    for (let p = 0; p < postCount; p++) {
      await prisma.group_posts.create({
        data: {
          group_id: group.id,
          user_id: faker.helpers.arrayElement(memberIds),
          content: faker.lorem.sentences({ min: 1, max: 3 }),
          image_url: faker.datatype.boolean({ probability: 0.4 })
            ? `https://picsum.photos/seed/gpost-${i}-${p}/800/500`
            : null,
          created_at: faker.date.recent({ days: 30 }),
        },
      });
    }

    // Events (1-2 per group) + Event Responses
    const eventCount = i < 4 ? 2 : 1;
    for (let e = 0; e < eventCount; e++) {
      const event = await prisma.events.create({
        data: {
          group_id: group.id,
          creator_id: creator.id,
          title: `${group.title.split(' ')[0]} ${faker.helpers.arrayElement([
            'Meetup',
            'Workshop',
            'Q&A Session',
            'Hackathon',
            'Walk & Talk',
          ])}`,
          description: faker.lorem.paragraph(),
          event_date: faker.date.soon({ days: 45 }),
          created_at: faker.date.recent({ days: 15 }),
        },
      });

      const responders = faker.helpers.arrayElements(memberIds, {
        min: Math.min(3, memberIds.length),
        max: Math.min(10, memberIds.length),
      });
      await prisma.event_responses.createMany({
        data: responders.map((uid) => ({
          event_id: event.id,
          user_id: uid,
          response: faker.helpers.arrayElement(['going', 'going', 'maybe', 'not_going']),
        })),
        skipDuplicates: true,
      });
    }
  }

  // 22. Conversations, 23. Conversation Participants, 24. Messages
  console.log('Seeding conversations, conversation_participants, and messages...');
  const allMessages: Array<{ id: string; conversation_id: string; sender_id: string }> = [];

  // 10 DM conversations + 4 group chats
  const dmPairs: Array<[string, string]> = [
    [demoUser.id, adminUser.id],
    [demoUser.id, users[2].id],
    [demoUser.id, users[3].id],
    [demoUser.id, users[4].id],
    ...pickUniquePairs(userIds.slice(2), 6),
  ];

  for (const [u1, u2] of dmPairs) {
    const conv = await prisma.conversations.create({
      data: {
        is_group: false,
        title: null,
        created_at: faker.date.recent({ days: 30 }),
      },
    });
    await prisma.conversation_participants.createMany({
      data: [
        { conversation_id: conv.id, user_id: u1 },
        { conversation_id: conv.id, user_id: u2 },
      ],
      skipDuplicates: true,
    });

    const msgCount = faker.number.int({ min: 6, max: 12 });
    let lastMsgTime = new Date(Date.now() - msgCount * 600_000);
    for (let m = 0; m < msgCount; m++) {
      lastMsgTime = new Date(lastMsgTime.getTime() + faker.number.int({ min: 60_000, max: 480_000 }));
      const senderId = m % 2 === 0 ? u1 : u2;
      const msg = await prisma.messages.create({
        data: {
          conversation_id: conv.id,
          sender_id: senderId,
          content: faker.lorem.sentence(),
          status: m === msgCount - 1
            ? faker.helpers.arrayElement(['sent', 'delivered'])
            : 'seen',
          created_at: lastMsgTime,
        },
      });
      allMessages.push({ id: msg.id, conversation_id: conv.id, sender_id: senderId });
    }
    await prisma.conversations.update({
      where: { id: conv.id },
      data: { updated_at: lastMsgTime },
    });
  }

  const groupChatTitles = [
    'Core Dev Squad',
    'Weekend Trip Planning',
    'Design Critique',
    'Coffee Crawl',
  ];
  for (let g = 0; g < groupChatTitles.length; g++) {
    const conv = await prisma.conversations.create({
      data: {
        is_group: true,
        title: groupChatTitles[g],
        created_at: faker.date.recent({ days: 45 }),
      },
    });
    const participantUsers = new Set<string>([demoUser.id]);
    for (const u of faker.helpers.arrayElements(users, { min: 3, max: 6 })) {
      participantUsers.add(u.id);
    }
    const pIds = Array.from(participantUsers);
    await prisma.conversation_participants.createMany({
      data: pIds.map((user_id) => ({
        conversation_id: conv.id,
        user_id,
      })),
      skipDuplicates: true,
    });

    const msgCount = faker.number.int({ min: 8, max: 14 });
    let lastMsgTime = new Date(Date.now() - msgCount * 900_000);
    for (let m = 0; m < msgCount; m++) {
      lastMsgTime = new Date(lastMsgTime.getTime() + faker.number.int({ min: 60_000, max: 600_000 }));
      const senderId = faker.helpers.arrayElement(pIds);
      const msg = await prisma.messages.create({
        data: {
          conversation_id: conv.id,
          sender_id: senderId,
          content: faker.lorem.sentence(),
          status: faker.helpers.arrayElement(['sent', 'delivered', 'seen']),
          created_at: lastMsgTime,
        },
      });
      allMessages.push({ id: msg.id, conversation_id: conv.id, sender_id: senderId });
    }
    await prisma.conversations.update({
      where: { id: conv.id },
      data: { updated_at: lastMsgTime },
    });
  }

  // 25. Notifications
  console.log('Seeding notifications...');
  const notificationTypes = ['like', 'comment', 'follow', 'message', 'reaction'] as const;
  const notificationRows = Array.from({ length: 80 }).map((_, idx) => {
    const recipient = idx < 15 ? demoUser : faker.helpers.arrayElement(users);
    const actor = faker.helpers.arrayElement(
      users.filter((u) => u.id !== recipient.id),
    );
    const type = faker.helpers.arrayElement([...notificationTypes]);
    let referenceId: string | null = null;
    if (type === 'like' || type === 'reaction') {
      referenceId = faker.helpers.arrayElement(posts).id;
    } else if (type === 'comment') {
      referenceId = faker.helpers.arrayElement(allComments).id;
    } else if (type === 'follow') {
      referenceId = actor.id;
    } else if (type === 'message') {
      referenceId = faker.helpers.arrayElement(allMessages).id;
    }

    return {
      user_id: recipient.id,
      actor_id: actor.id,
      type,
      reference_id: referenceId,
      is_read: faker.datatype.boolean({ probability: 0.45 }),
      created_at: faker.date.recent({ days: 14 }),
    };
  });
  await prisma.notifications.createMany({ data: notificationRows });

  // 26. Notification Preferences (1 per user)
  console.log('Seeding notification_preferences...');
  await prisma.notification_preferences.createMany({
    data: users.map((u) => ({
      user_id: u.id,
      likes: faker.datatype.boolean({ probability: 0.85 }),
      comments: faker.datatype.boolean({ probability: 0.9 }),
      follows: faker.datatype.boolean({ probability: 0.9 }),
      messages: true,
      group_activity: faker.datatype.boolean({ probability: 0.75 }),
      email_enabled: faker.datatype.boolean({ probability: 0.3 }),
    })),
    skipDuplicates: true,
  });

  // 27. Reports
  console.log('Seeding reports...');
  const reportReasons = ['spam', 'harassment', 'hate_speech', 'nudity', 'other'] as const;
  const reportStatuses = ['pending', 'reviewed', 'resolved', 'dismissed'] as const;
  const targetTypes = ['user', 'post', 'comment', 'group'] as const;

  const reportRows = Array.from({ length: 14 }).map(() => {
    const reporter = faker.helpers.arrayElement(users);
    const targetType = faker.helpers.arrayElement([...targetTypes]);
    let targetId: string;
    if (targetType === 'user') {
      targetId = faker.helpers.arrayElement(users.filter((u) => u.id !== reporter.id)).id;
    } else if (targetType === 'post') {
      targetId = faker.helpers.arrayElement(posts).id;
    } else if (targetType === 'comment') {
      targetId = faker.helpers.arrayElement(allComments).id;
    } else {
      targetId = faker.helpers.arrayElement(groups).id;
    }

    const status = faker.helpers.arrayElement([...reportStatuses]);
    const reviewer =
      status === 'pending' ? null : faker.helpers.arrayElement(moderators).id;

    return {
      reporter_id: reporter.id,
      target_type: targetType,
      target_id: targetId,
      reason: faker.helpers.arrayElement([...reportReasons]),
      description: faker.lorem.sentence(),
      status,
      reviewed_by: reviewer,
      created_at: faker.date.recent({ days: 20 }),
    };
  });
  await prisma.reports.createMany({ data: reportRows });

  // 28. Activities
  console.log('Seeding activities...');
  const activitySpecs = [
    () => ({
      action: 'login',
      metadata: { device: faker.helpers.arrayElement(devices), ip: faker.internet.ipv4() },
    }),
    () => ({
      action: 'create_post',
      metadata: { post_id: faker.helpers.arrayElement(posts).id },
    }),
    () => ({
      action: 'like_post',
      metadata: { post_id: faker.helpers.arrayElement(posts).id },
    }),
    () => ({
      action: 'join_group',
      metadata: { group_id: faker.helpers.arrayElement(groups).id },
    }),
    () => ({
      action: 'create_story',
      metadata: { story_id: faker.helpers.arrayElement(stories).id },
    }),
    () => ({
      action: 'update_profile',
      metadata: { fields: ['bio', 'avatar_url'] },
    }),
  ];

  await prisma.activities.createMany({
    data: Array.from({ length: 60 }).map(() => {
      const user = faker.helpers.arrayElement(users);
      const spec = faker.helpers.arrayElement(activitySpecs)();
      return {
        user_id: user.id,
        action: spec.action,
        metadata: spec.metadata,
        created_at: faker.date.recent({ days: 21 }),
      };
    }),
  });

  // Print final counts for all 28 tables
  const counts = {
    users: await prisma.users.count(),
    sessions: await prisma.sessions.count(),
    follows: await prisma.follows.count(),
    follow_requests: await prisma.follow_requests.count(),
    blocked_users: await prisma.blocked_users.count(),
    muted_users: await prisma.muted_users.count(),
    posts: await prisma.posts.count(),
    comments: await prisma.comments.count(),
    likes: await prisma.likes.count(),
    reactions: await prisma.reactions.count(),
    saved_posts: await prisma.saved_posts.count(),
    stories: await prisma.stories.count(),
    story_views: await prisma.story_views.count(),
    media: await prisma.media.count(),
    hashtags: await prisma.hashtags.count(),
    post_hashtags: await prisma.post_hashtags.count(),
    groups: await prisma.groups.count(),
    group_members: await prisma.group_members.count(),
    group_posts: await prisma.group_posts.count(),
    events: await prisma.events.count(),
    event_responses: await prisma.event_responses.count(),
    conversations: await prisma.conversations.count(),
    conversation_participants: await prisma.conversation_participants.count(),
    messages: await prisma.messages.count(),
    notifications: await prisma.notifications.count(),
    notification_preferences: await prisma.notification_preferences.count(),
    reports: await prisma.reports.count(),
    activities: await prisma.activities.count(),
  };

  console.log('\nSeeded row counts across all 28 tables:');
  console.table(counts);
  console.log('Demo accounts (password: password123):');
  console.log('  - demo@social.dev  (role: user)');
  console.log('  - admin@social.dev (role: admin)');
  console.log('  - mod@social.dev   (role: moderator)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
