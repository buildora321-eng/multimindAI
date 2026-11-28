import { ChatGroq } from "@langchain/groq"
import { ChatOpenRouter } from "@langchain/openrouter";


const groq=new ChatGroq({
    model:"openai/gpt-oss-120b",
    
})

const screenshotModel = new ChatGroq({
    model: "qwen/qwen3.8-27b"
})

const openrouter= new ChatOpenRouter({
  model: "deepseek/deepseek-chat",
  temperature: 0,
  maxTokens: 3000
})

export const getModel=async (agent)=>{
    switch (agent) {
        case "screenshot":
            return screenshotModel;
        case "chat":
            return groq;
        case "search" :
            return groq;
        case "coding":
            return openrouter;

        default:
          return groq;
    }
}