import express from "express"
import dotenv from "dotenv"
import connectDb from "./config/db.js"
import router from "./routes/chat.routes.js"

dotenv.config()

const port =process.env.PORT || 8002

const app=express()
app.use("/save-message", express.json({ limit: "6mb" }))
app.use(express.json())
app.use("/",router)
app.get("/",(req,res)=>{
    res.json({message:"hey buddy i'm chat"})
})


app.listen(port,()=>{
    console.log(`chat started at ${port}`)
    connectDb()
})