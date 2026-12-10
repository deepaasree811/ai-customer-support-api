import { ApiError } from "@google/genai";

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 1000;
const MAX_SERVER_DELAY_MS = 10_000;

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getStatus(error: unknown): number | undefined {
    if (error instanceof ApiError) {
        return error.status;
    }
    return undefined;
}

function isRetryable(status: number): boolean {
    return status === 408 || status === 429 || status >= 500;
}

function getServerDelayMs(error: unknown): number | undefined {
    if (!(error instanceof ApiError)) {
        return undefined;
    }
    const match = /"retryDelay":"(\d+)/.exec(error.message);
    return match ? Number(match[1]) * 1000 : undefined;
}

export async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        try {
            return await fn();
        } catch (error) {
            const status = getStatus(error);
            const serverDelay = getServerDelayMs(error);

            const canRetry =
                attempt < MAX_RETRIES &&
                status !== undefined &&
                isRetryable(status) &&
                (serverDelay === undefined || serverDelay <= MAX_SERVER_DELAY_MS);

            if (!canRetry) {
                throw error;
            }

            const backoff = BASE_DELAY_MS * 2 ** attempt;
            const jitter = Math.random() * 250;
            const waitMs = Math.max(backoff, serverDelay ?? 0) + jitter;

            console.warn(
                `Gemini error ${status}. Retry ${attempt + 1}/${MAX_RETRIES} in ${Math.round(waitMs)} ms`,
            );
            await sleep(waitMs);
        }
    }
}