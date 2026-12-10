import "dotenv/config"
import express from "express"
import mongoose from "mongoose"
import connectDb from "./config/db.js"
import { registerHealth, requireReady } from "../../shared/serviceRuntime.js"
import redis from "../../shared/redis/redis.js"
import router from "./routes/auth.route.js"

const port =process.env.PORT || 8001

const app=express()
const ready = () => mongoose.connection.readyState === 1 && redis.status === "ready"
registerHealth(app, ready)
app.get("/",(req,res)=>{
    res.json({message:"hey buddy i'm auth"})
})
app.use(express.json())
app.use(["/register", "/login", "/me", "/sso"], requireReady(ready))
app.use("/",router)


app.listen(port,()=>{
    console.log(`auth started at ${port}`)
    connectDb()
})
