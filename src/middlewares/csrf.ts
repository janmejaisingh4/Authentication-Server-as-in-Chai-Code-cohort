import csurf from "csurf";
import { config } from "../config";
import { Request, Response, NextFunction } from "express";

export const csrfProtection = csurf({
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  },
});

export function exposeCsrfToken(req: Request, res: Response, next: NextFunction) {
  if (req.csrfToken) {
    res.cookie(config.csrf.cookieName, req.csrfToken(), {
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
  next();
}
