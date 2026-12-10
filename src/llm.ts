import type { LanguageModel } from "ai";
import { createGoogle } from "@ai-sdk/google";
import { ollama } from "ai-sdk-ollama";
import { env } from "./env.js";

const google = createGoogle({ apiKey: env.GEMINI_API_KEY });

export function getModel(): LanguageModel {
    if (env.LLM_PROVIDER === "ollama") {
        return ollama(env.OLLAMA_MODEL);
    }
    return google(env.GEMINI_MODEL);
}

export function getModelName(): string {
    return env.LLM_PROVIDER === "ollama"
        ? `ollama/${env.OLLAMA_MODEL}`
        : `google/${env.GEMINI_MODEL}`;
}