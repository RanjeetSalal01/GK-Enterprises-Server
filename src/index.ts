import app from './app';
import { config } from './config/env';
import { connectToDatabase } from './config/database';

async function startServer(): Promise<void> {
  await connectToDatabase(config.mongoUri);

  app.listen(config.port, () => {
    console.log(`Backend listening on port ${config.port}.`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Failed to start backend:', error);
  process.exitCode = 1;
});
