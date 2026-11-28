import Redis from "ioredis"

const redis=new Redis(process.env.REDIS_URL)

redis.on("connect",()=>{
    console.log("redis connected")
})

export default redis

// REDIS_URL="rediss://default:gQAAAAAAAgZtAAIgcDEzMDA2OTA0MTA3ZGY0NGE0OTEzNjg3MTVlMzY4MDk2Ng@meet-primate-132717.upstash.io:6379"