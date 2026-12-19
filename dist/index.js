import app from "./app.js";
import { config } from "./config/env.js";
import { connectToDatabase } from "./config/database.js";
async function startServer() {
    await connectToDatabase(config.mongoUri);
    app.listen(config.port, () => {
        console.log(`Backend listening on port ${config.port}.`);
    });
}
startServer().catch((error) => {
    console.error("Failed to start backend:", error);
    process.exitCode = 1;
});
