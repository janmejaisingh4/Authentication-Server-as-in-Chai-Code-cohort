import { Router } from "express";
import { csrfProtection, exposeCsrfToken } from "../../middlewares/csrf";
import { authenticateToken } from "../../middlewares/auth";
import {
  register,
  login,
  logout,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
} from "./auth.controller";

const router = Router();

router.post("/register", csrfProtection, exposeCsrfToken, register);
router.post("/login", csrfProtection, exposeCsrfToken, login);
router.post("/logout", authenticateToken, logout);
router.get("/verify-email", verifyEmail);
router.post("/request-password-reset", csrfProtection, exposeCsrfToken, requestPasswordReset);
router.post("/reset-password", csrfProtection, exposeCsrfToken, resetPassword);

export default router;
