import express from "express";
import { randomUUID } from "node:crypto";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { env } from "./env.js";
import { getHistory, saveMessage } from "./messages.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
const MODEL = "gemini-3.6-flash";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SYSTEM_INSTRUCTION =
    "You are a friendly support agent for StyleKart, a fashion store. " +
    "Returns are accepted within 7 days of delivery if items are unworn with tags. " +
    "Refunds go to the original payment method within 5 business days. " +
    "Only use these facts. If you don't know something, say a human agent will help. " +
    "Reply in plain text without Markdown.";

const INPUT_PRICE_PER_MILLION = 1;
const OUTPUT_PRICE_PER_MILLION = 4;

const app = express();
app.use(express.json());

app.post("/chat", async (req, res) => {
    const message = req.body?.message;
    const requestedId = req.body?.conversationId;

    if (typeof message !== "string" || message.trim() === "") {
        res.status(400).json({ error: 'Send JSON like { "message": "your question" }' });
        return;
    }

    if (
        requestedId !== undefined &&
        (typeof requestedId !== "string" || !UUID_PATTERN.test(requestedId))
    ) {
        res.status(400).json({ error: "conversationId must be a valid UUID" });
        return;
    }

    const conversationId: string = requestedId ?? randomUUID();
    if (typeof message !== "string" || message.trim() === "") {
        res.status(400).json({ error: 'Send JSON like { "message": "your question" }' });
        return;
    }

    const history = await getHistory(conversationId);
    history.push({ role: "user", parts: [{ text: message }] });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ conversationId })}\n\n`);

    const stream = await ai.models.generateContentStream({
        model: MODEL,
        contents: history,
        config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
    });

    let fullReply = "";
    let inputTokens = 0;
    let outputTokens = 0;
    let thinkingTokens = 0;

    for await (const chunk of stream) {
        const text = chunk.text ?? "";
        if (text) {
            fullReply += text;
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }

        if (chunk.usageMetadata) {
            inputTokens = chunk.usageMetadata.promptTokenCount ?? 0;
            outputTokens = chunk.usageMetadata.candidatesTokenCount ?? 0;
            thinkingTokens = chunk.usageMetadata.thoughtsTokenCount ?? 0;
        }
    }

    await saveMessage(conversationId, "user", message);
    await saveMessage(conversationId, "model", fullReply);

    const cost =
        (inputTokens / 1_000_000) * INPUT_PRICE_PER_MILLION +
        ((outputTokens + thinkingTokens) / 1_000_000) * OUTPUT_PRICE_PER_MILLION;

    const usage = {
        input: inputTokens,
        output: outputTokens,
        thinking: thinkingTokens,
        cost: Number(cost.toFixed(6)),
    };
    res.write(`data: ${JSON.stringify({ usage })}\n\n`);

    res.write("data: [DONE]\n\n");
    res.end();
});

app.get("/conversations/:id", async (req, res) => {
    const id = req.params.id;

    if (!UUID_PATTERN.test(id)) {
        res.status(400).json({ error: "conversationId must be a valid UUID" });
        return;
    }

    const messages = await getHistory(id);

    if (messages.length === 0) {
        res.status(404).json({ error: "Conversation not found" });
        return;
    }

    res.json({ conversationId: id, messages });
});

const PORT = 3000;

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});