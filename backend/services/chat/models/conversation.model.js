import mongoose from "mongoose";

const conversationSchema=new mongoose.Schema({
    title:{
        type:String,
        default:"New Chat"
    },
    deletedAt: {
        type: Date,
        default: null
    },
    userId:{
        type:String
    }
},{
    timestamps:true
})

const Conversation=mongoose.model("Conversation",conversationSchema)
export default Conversation;