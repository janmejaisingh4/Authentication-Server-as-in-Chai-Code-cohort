import { NextFunction, Request, Response } from "express";

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  const status = err instanceof Error && "status" in err ? (err as any).status : 500;
  const message = err instanceof Error ? err.message : "Internal server error";
  console.error(err);
  res.status(typeof status === "number" ? status : 500).json({ error: message });
}
