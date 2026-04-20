import { Request, Response } from "express";
import { findUserById, listUsers } from "./user.service";

export async function getProfile(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const user = await findUserById(Number(req.user.sub));
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  return res.json({ id: user.id, email: user.email, name: user.name, role: user.role, email_verified: user.email_verified });
}

export async function getAllUsers(req: Request, res: Response) {
  const users = await listUsers();
  return res.json(users);
}
