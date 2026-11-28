import { ChatGroq } from "@langchain/groq"
import { ChatOpenRouter } from "@langchain/openrouter"
import { createCodingModel } from "../utils/codingProvider.js";


const groq=new ChatGroq({
    model:"openai/gpt-oss-120b",
    
})

const screenshotModel = new ChatGroq({
    model: "qwen/qwen3.8-27b"
})

const openrouter = process.env.OPENROUTER_API_KEY?.trim() ? new ChatOpenRouter({
  model: "deepseek/deepseek-chat",
  temperature: 0,
  maxTokens: 3000
}) : null

const codingFallback = new ChatGroq({
    model: "openai/gpt-oss-120b",
    temperature: 0,
    maxTokens: 5000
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
            return createCodingModel(openrouter, codingFallback);

        default:
          return groq;
    }
}