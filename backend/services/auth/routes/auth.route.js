import express from "express"
import { createBuildoraToken, getAuthenticatedUser, login, logOut, redeemBuildoraToken, register } from "../controllers/auth.controller.js"
import { manualAuthRateLimit, requireSession } from "../../../shared/auth/index.js"

import redis from "../../../shared/redis/redis.js"
import { readGatewaySecret, requireAuthGateway } from "../../../shared/auth/middleware/gatewayAuth.js"

const router= express.Router()

router.use(requireAuthGateway(readGatewaySecret()))

router.post("/register", manualAuthRateLimit("register", redis), register)
router.post("/login", manualAuthRateLimit("login", redis), login)
router.get("/me", requireSession, getAuthenticatedUser)
router.post("/sso/buildora", requireSession, createBuildoraToken)
router.post("/sso/buildora/redeem", redeemBuildoraToken)
router.post("/logout", logOut)
// Keep the existing Google sign-out URL working for older clients.
router.get("/logout", logOut)

export default router
