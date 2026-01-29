const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create a default user for testing
  const hashedPassword = await bcrypt.hash('password123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'test@example.com' },
    update: {},
    create: {
      email: 'test@example.com',
      name: 'Test User',
      passwordHash: hashedPassword,
    },
  });

  console.log(`Created user with id: ${user.id}`);

  // Create a sample playlist
  const playlist = await prisma.playlist.create({
    data: {
      youtubePlaylistId: 'PLSamplePlaylistId',
      title: 'Sample Learning Playlist',
      description: 'A sample playlist for testing purposes',
      userId: user.id,
    },
  });

  console.log(`Created playlist with id: ${playlist.id}`);

  // Create sample videos
  const videos = await Promise.all([
    prisma.video.create({
      data: {
        youtubeVideoId: 'sampleVideoId1',
        title: 'Introduction to the Course',
        description: 'Welcome to our learning platform',
        position: 1,
        duration: 300, // 5 minutes in seconds
        thumbnailUrl: 'https://img.youtube.com/vi/sampleVideoId1/maxresdefault.jpg',
        playlistId: playlist.id,
      },
    }),
    prisma.video.create({
      data: {
        youtubeVideoId: 'sampleVideoId2',
        title: 'Advanced Concepts',
        description: 'Deep dive into advanced topics',
        position: 2,
        duration: 600, // 10 minutes in seconds
        thumbnailUrl: 'https://img.youtube.com/vi/sampleVideoId2/maxresdefault.jpg',
        playlistId: playlist.id,
      },
    }),
  ]);

  console.log(`Created ${videos.length} videos`);

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });