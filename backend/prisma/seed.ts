import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing database...');
  // Delete everything in reverse order of dependence
  await prisma.activities.deleteMany();
  await prisma.notifications.deleteMany();
  await prisma.messages.deleteMany();
  await prisma.event_responses.deleteMany();
  await prisma.events.deleteMany();
  await prisma.group_posts.deleteMany();
  await prisma.group_members.deleteMany();
  await prisma.groups.deleteMany();
  await prisma.comments.deleteMany();
  await prisma.likes.deleteMany();
  await prisma.saved_posts.deleteMany();
  await prisma.posts.deleteMany();
  await prisma.follows.deleteMany();
  await prisma.follow_requests.deleteMany();
  await prisma.blocked_users.deleteMany();
  await prisma.sessions.deleteMany();
  await prisma.conversations.deleteMany();
  await prisma.users.deleteMany();

  console.log('Seeding 20 Users...');
  const users = await Promise.all(
    Array.from({ length: 20 }).map(() =>
      prisma.users.create({
        data: {
          email: faker.internet.email(),
          password_hash: faker.internet.password(), // Mock password hash
          first_last_name: faker.person.fullName(),
          avatar_url: faker.image.avatar(),
          is_private: faker.datatype.boolean(),
          is_online: faker.datatype.boolean(),
        },
      })
    )
  );

  console.log('Seeding 5 Groups...');
  const groups = await Promise.all(
    Array.from({ length: 5 }).map(() =>
      prisma.groups.create({
        data: {
          title: faker.company.name(),
          description: faker.lorem.paragraph(),
          creator_id: faker.helpers.arrayElement(users).id,
        },
      })
    )
  );

  console.log('Seeding 50 Posts...');
  const posts = await Promise.all(
    Array.from({ length: 50 }).map(() =>
      prisma.posts.create({
        data: {
          user_id: faker.helpers.arrayElement(users).id,
          content: faker.lorem.sentences(3),
          image_url: faker.datatype.boolean() ? faker.image.urlPicsumPhotos() : null,
          privacy: faker.helpers.arrayElement(['public', 'private', 'friends']),
        },
      })
    )
  );

  console.log('Seeding Follows & Network...');
  for (const user of users) {
    const following = faker.helpers.arrayElements(users, { min: 2, max: 8 });
    for (const followedUser of following) {
      if (user.id !== followedUser.id) {
        await prisma.follows.create({
          data: {
            follower_id: user.id,
            following_id: followedUser.id,
          },
        }).catch(() => {}); // Catch duplicates
      }
    }
  }

  console.log('Seeding Comments & Likes...');
  for (const post of posts) {
    const likers = faker.helpers.arrayElements(users, { min: 0, max: 10 });
    for (const liker of likers) {
      await prisma.likes.create({
        data: {
          user_id: liker.id,
          post_id: post.id,
        },
      }).catch(() => {});
    }

    const commentAuthors = faker.helpers.arrayElements(users, { min: 1, max: 5 });
    for (const author of commentAuthors) {
      await prisma.comments.create({
        data: {
          post_id: post.id,
          user_id: author.id,
          content: faker.lorem.sentence(),
        },
      });
    }
  }

  console.log('Seeding Group Members...');
  for (const group of groups) {
    const members = faker.helpers.arrayElements(users, { min: 3, max: 15 });
    for (const member of members) {
      await prisma.group_members.create({
        data: {
          group_id: group.id,
          user_id: member.id,
          role: faker.helpers.arrayElement(['admin', 'member']),
        },
      }).catch(() => {});
    }
  }

  console.log('Seeding Conversations & Messages...');
  const conversations = await Promise.all(
    Array.from({ length: 5 }).map(() =>
      prisma.conversations.create({
        data: {
          is_group: false,
        },
      })
    )
  );

  for (const conversation of conversations) {
    const participants = faker.helpers.arrayElements(users, 2);
    for (let i = 0; i < 5; i++) {
      await prisma.messages.create({
        data: {
          conversation_id: conversation.id,
          sender_id: faker.helpers.arrayElement(participants).id,
          content: faker.lorem.sentence(),
          status: faker.helpers.arrayElement(['sent', 'delivered', 'seen']),
        },
      });
    }
  }

  console.log('Database Seeding Completed Successfully! 🚀');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
