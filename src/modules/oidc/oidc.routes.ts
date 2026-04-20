import { Router } from "express";
import { authenticateToken } from "../../middlewares/auth";
import { openIdConfiguration, jwks, authorize, token, userinfo } from "./oidc.controller";

const router = Router();

router.get("/.well-known/openid-configuration", openIdConfiguration);
router.get("/jwks.json", jwks);
router.get("/authorize", authenticateToken, authorize);
router.post("/token", token);
router.get("/userinfo", authenticateToken, userinfo);

export default router;
