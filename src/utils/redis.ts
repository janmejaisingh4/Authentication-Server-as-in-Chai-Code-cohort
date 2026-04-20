import { createClient } from "redis";
import { config } from "../config";

export const redisClient = createClient({ url: config.redisUrl });

redisClient.on("error", (error) => {
  console.error("Redis error", error);
});

export async function connectRedis() {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
}
