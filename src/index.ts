import app from "./app.ts";
import { config } from "./config/env.ts";
import { connectToDatabase } from "./config/database.ts";

async function startServer(): Promise<void> {
  await connectToDatabase(config.mongoUri);

  app.listen(config.port, () => {
    console.log(`Backend listening on port ${config.port}.`);
  });
}

startServer().catch((error: unknown) => {
  console.error("Failed to start backend:", error);
  process.exitCode = 1;
});
