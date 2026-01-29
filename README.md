# YouTube Learning Platform

A comprehensive learning platform that transforms YouTube playlists into structured, distraction-free courses with progress tracking, note-taking, AI-powered doubt resolution, and learning analytics.

## Features

- **YouTube Playlist Integration**: Import any public YouTube playlist and convert it into a structured course
- **Progress Tracking**: Track your learning progress across videos in a playlist
- **Note Taking**: Add personal notes at specific timestamps in videos
- **AI Doubt Resolution**: Ask questions about video content and get AI-powered answers
- **Learning Analytics**: Visualize your learning progress and engagement metrics
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices

## Tech Stack

### Backend
- Node.js with Express.js
- PostgreSQL with Prisma ORM
- Redis for caching
- YouTube Data API v3
- OpenAI API for AI-powered responses
- NextAuth.js for authentication

### Frontend
- Next.js 14 with App Router
- React 18
- TypeScript
- Tailwind CSS
- Shadcn UI Components
- React Query/SWR for data fetching
- React YouTube for video embedding
- Recharts for data visualization

## Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- Redis
- YouTube Data API Key
- OpenAI API Key (optional)

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd YT-Project
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Set up environment variables by copying `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit the `.env` file with your configuration:

```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/youtube_learning_platform"

# JWT
JWT_SECRET="your-super-secret-jwt-key-here-make-it-long-and-random"
JWT_EXPIRES_IN="7d"

# YouTube API
YOUTUBE_API_KEY="your-youtube-api-key-here"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-nextauth-secret-here"

# Google OAuth (optional)
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Redis (for caching)
REDIS_URL="redis://localhost:6379"

# OpenAI API (for AI features)
OPENAI_API_KEY="your-openai-api-key-here"

# Frontend URL
FRONTEND_URL="http://localhost:3000"

# Port
PORT=5000

# Logging
NODE_ENV=development
```

Generate Prisma client:

```bash
npx prisma generate
```

Run database migrations:

```bash
npx prisma migrate dev
```

Seed the database (optional):

```bash
npx prisma db seed
```

Start the backend server:

```bash
npm run dev
```

### 3. Frontend Setup

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Set up environment variables by copying `.env.local.example` to `.env.local`:

```bash
cp .env.local.example .env.local
```

Edit the `.env.local` file:

```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:5000
```

Start the frontend development server:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.



## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login a user
- `GET /api/auth/profile` - Get user profile (requires authentication)

### Playlists
- `POST /api/playlists` - Import a YouTube playlist (requires authentication)
- `GET /api/playlists` - Get all user playlists (requires authentication)
- `GET /api/playlists/:playlistId` - Get a specific playlist (requires authentication)
- `DELETE /api/playlists/:playlistId` - Delete a playlist (requires authentication)

### Progress
- `GET /api/progress/:videoId` - Get progress for a specific video (requires authentication)
- `PUT /api/progress/:videoId` - Update progress for a specific video (requires authentication)
- `GET /api/progress/playlist/:playlistId` - Get progress for all videos in a playlist (requires authentication)

### Notes
- `POST /api/notes` - Create a new note (requires authentication)
- `GET /api/notes/video/:videoId` - Get all notes for a specific video (requires authentication)
- `GET /api/notes/playlist/:playlistId` - Get all notes for a specific playlist (requires authentication)
- `GET /api/notes` - Get all user notes (requires authentication)
- `PUT /api/notes/:noteId` - Update a note (requires authentication)
- `DELETE /api/notes/:noteId` - Delete a note (requires authentication)

### AI Queries
- `POST /api/ask-ai` - Ask AI a question about a video (requires authentication)
- `GET /api/ask-ai/video/:videoId` - Get all AI queries for a specific video (requires authentication)
- `GET /api/ask-ai/playlist/:playlistId` - Get all AI queries for a specific playlist (requires authentication)

### Analytics
- `GET /api/analytics/dashboard` - Get user analytics dashboard data (requires authentication)
- `GET /api/analytics/playlist/:playlistId` - Get detailed analytics for a specific playlist (requires authentication)

## Architecture

### Database Schema
The application uses PostgreSQL with the following main entities:

- **Users**: Store user information
- **Playlists**: Represent imported YouTube playlists
- **Videos**: Individual videos within playlists
- **UserProgress**: Track progress for each user-video combination
- **UserNotes**: Personal notes taken by users
- **UserQueries**: Questions asked to the AI and responses

### Security
- JWT-based authentication
- Input validation using Zod
- Password hashing with bcrypt
- Rate limiting to prevent abuse
- CORS configured for frontend-backend communication

### Scalability Features
- Connection pooling with pg-pool
- Redis caching for frequently accessed data
- Pagination for large datasets
- Async/await for non-blocking I/O operations
- Proper error handling and logging

## Development

### Running Tests
Coming soon...

### Code Formatting
The project uses ESLint and Prettier for code formatting. Make sure to run the formatters before committing code:

```bash
npm run format
npm run lint
```

## Deployment

The application is designed to be deployed on platforms like Vercel, Heroku, or AWS.

### Environment Variables for Production
Make sure to set the following environment variables in your production environment:

- `NODE_ENV=production`
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT signing
- `YOUTUBE_API_KEY` - YouTube Data API key
- `NEXTAUTH_SECRET` - NextAuth secret
- `REDIS_URL` - Redis connection string
- `OPENAI_API_KEY` - OpenAI API key (if using AI features)
- `NEXT_PUBLIC_BACKEND_URL` - Backend URL for frontend

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

If you encounter any issues or have questions, please file an issue in the GitHub repository.

---

Built with ❤️ for lifelong learners everywhere.