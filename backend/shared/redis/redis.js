import Redis from "ioredis"

const redis=new Redis(process.env.REDIS_URL, { connectTimeout: 5000, commandTimeout: 5000, maxRetriesPerRequest: 1 })

redis.on("connect",()=>{
    console.log("redis connected")
})

redis.on("error", error => {
    console.error("Redis connection error", { name: error.name, code: error.code });
})

export default redis
