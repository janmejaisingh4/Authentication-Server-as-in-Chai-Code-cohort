import app from "./app";
import { config } from "./config";
import { connectRedis } from "./utils/redis";

const start = async () => {
  await connectRedis();
  app.listen(config.port, () => {
    console.log(`Authentication service running on http://localhost:${config.port}`);
  });
};

start().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
