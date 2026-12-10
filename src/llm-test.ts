import { streamText } from "ai";
import { getModel, getModelName } from "./llm.js";
import { SUPPORT_SYSTEM_PROMPT } from "./prompts.js";

console.log(`Using ${getModelName()}\n`);
const start = Date.now();

const result = streamText({
    model: getModel(),
    instructions: SUPPORT_SYSTEM_PROMPT,
    messages: [{ role: "user", content: "Hi, I'm Priya. Can I return a shirt that doesn't fit?" }],
    providerOptions: { google: { thinkingConfig: { thinkingLevel: "low" } } },
});

for await (const part of result.stream) {
    if (part.type === "text-delta") {
        process.stdout.write(part.text);
    } else if (part.type === "error") {
        console.error("\nError:", part.error);
    } else if (part.type === "finish") {
        const usage = part.totalUsage;
        console.log(`\n\nInput tokens: ${usage.inputTokens}, output tokens: ${usage.outputTokens}`);
    }
}

console.log(`Time: ${Date.now() - start} ms`);