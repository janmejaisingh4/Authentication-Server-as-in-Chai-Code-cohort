import { RateLimiterRedis } from "rate-limiter-flexible";
import { Request, Response, NextFunction } from "express";
import { redisClient } from "../utils/redis";

const limiter = new RateLimiterRedis({
  storeClient: redisClient as any,
  keyPrefix: "auth_service_rate",
  points: 15,
  duration: 60,
  blockDuration: 60,
});

export async function rateLimiter(req: Request, res: Response, next: NextFunction) {
  try {
    await limiter.consume(req.ip);
    next();
  } catch (error) {
    res.status(429).json({ error: "Too many requests. Please wait and try again." });
  }
}
