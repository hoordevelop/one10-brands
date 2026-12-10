import { getEnv } from './config/env';
import { prisma } from './lib/prisma';
import { createApp } from './app';

async function bootstrap() {
  const env = getEnv();
  const app = createApp();

  await prisma.$connect();

  const server = app.listen(env.PORT, () => {
    console.log(`[tackle-fit-api] Running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`[tackle-fit-api] Admin Panel -> http://localhost:${env.PORT}/admin`);
    console.log(`[tackle-fit-api] API Docs    -> http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[tackle-fit-api] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[tackle-fit-api] Fatal startup error:', err);
  process.exit(1);
});
