import { Router } from "express";
import { authenticateToken, requireAdmin } from "../../middlewares/auth";
import { getProfile, getAllUsers } from "./user.controller";

const router = Router();

router.get("/me", authenticateToken, getProfile);
router.get("/admin/users", authenticateToken, requireAdmin, getAllUsers);

export default router;
