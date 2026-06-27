import "dotenv/config";

import { OpenAIClient } from "@anvia/openai";
import { tavily } from "@tavily/core";

export const openAiClient = new OpenAIClient({
  apiKey: process.env.OPENCODE_API_KEY,
  baseUrl: "https://opencode.ai/zen/go/v1",
});

export const getModel = (modelName: string = "kimi-k2.6") =>
  openAiClient.completionModel(modelName);

export const tavilyClient = tavily({ apiKey: process.env.TAVILY_API_KEY! });
