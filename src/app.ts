import express from "express";
import cookieParser from "cookie-parser";
import "express-async-errors";
import { json, urlencoded } from "express";
import authRouter from "./modules/auth/auth.routes";
import oidcRouter from "./modules/oidc/oidc.routes";
import userRouter from "./modules/user/user.routes";
import { errorHandler } from "./middlewares/errorHandler";
import { rateLimiter } from "./middlewares/rateLimiter";
import { csrfProtection, exposeCsrfToken } from "./middlewares/csrf";

const app = express();

app.use(json());
app.use(urlencoded({ extended: true }));
app.use(cookieParser());
app.use(rateLimiter);

app.get("/csrf-token", csrfProtection, exposeCsrfToken, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

app.use("/auth", authRouter);
app.use("/", oidcRouter);
app.use("/user", userRouter);

app.use(errorHandler);

export default app;
