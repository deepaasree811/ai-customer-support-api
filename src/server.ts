import express, { type Response } from "express";
import { randomUUID } from "node:crypto";
import { streamText, type LanguageModelUsage } from "ai";
import { env } from "./env.js";
import { getModel, getModelName } from "./llm.js";
import { getHistory, saveMessage } from "./messages.js";
import { PROMPT_VERSION, SUPPORT_SYSTEM_PROMPT } from "./prompts.js";
import { getStatus, isUnreachable } from "./retry.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const INPUT_PRICE_PER_MILLION = 1;
const OUTPUT_PRICE_PER_MILLION = 4;

const app = express();
app.use(express.json());

function openStream(res: Response, conversationId: string): void {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ conversationId })}\n\n`);
}

function estimateCost(usage: LanguageModelUsage | undefined): number {
    if (env.LLM_PROVIDER === "ollama" || !usage) {
        return 0;
    }
    const input = usage.inputTokens ?? 0;
    const output = usage.outputTokens ?? 0;
    const cost =
        (input / 1_000_000) * INPUT_PRICE_PER_MILLION +
        (output / 1_000_000) * OUTPUT_PRICE_PER_MILLION;
    return Number(cost.toFixed(6));
}

app.post("/chat", async (req, res) => {
    // --- 1. Validate the input (before anything else) ---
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

    try {
        const history = await getHistory(conversationId);
        history.push({ role: "user", content: message });

        const result = streamText({
            model: getModel(),
            instructions: SUPPORT_SYSTEM_PROMPT,
            messages: history,
            maxRetries: 2,
            timeout: 120_000,
            providerOptions: { google: { thinkingConfig: { thinkingLevel: "low" } } },
            onError: () => { },
        });
        let fullReply = "";
        let usage: LanguageModelUsage | undefined;

        for await (const part of result.stream) {
            if (part.type === "text-delta") {
                if (!res.headersSent) {
                    openStream(res, conversationId);
                }
                fullReply += part.text;
                res.write(`data: ${JSON.stringify({ text: part.text })}\n\n`);
            } else if (part.type === "error") {
                throw part.error;
            } else if (part.type === "finish") {
                usage = part.totalUsage;
            }
        }
        if (!res.headersSent) {
            openStream(res, conversationId);
        }

        await saveMessage(conversationId, "user", message);
        await saveMessage(conversationId, "model", fullReply);

        const summary = {
            model: getModelName(),
            promptVersion: PROMPT_VERSION,
            input: usage?.inputTokens ?? 0,
            output: usage?.outputTokens ?? 0,
            cost: estimateCost(usage),
        };
        res.write(`data: ${JSON.stringify({ usage: summary })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
    } catch (error) {
        // --- 8. Any error lands here: log it for us, show a friendly message to the customer ---
        console.error("Chat failed:", error);

        const status = getStatus(error);
        let httpStatus = 500;
        let friendly = "Sorry, something went wrong. Please try again.";

        if (status === 429) {
            httpStatus = 503;
            friendly = "Our assistant is busy right now. Please try again in a few minutes.";
        } else if (isUnreachable(error)) {
            httpStatus = 503;
            friendly = "Our assistant is temporarily unavailable. Please try again in a moment.";
        }
        if (!res.headersSent) {
            // Error before streaming started: send a normal HTTP error
            res.status(httpStatus).json({ error: friendly });
        } else {
            // Error during streaming: status already sent, so send an SSE error event
            res.write(`data: ${JSON.stringify({ error: friendly })}\n\n`);
            res.end();
        }
    }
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