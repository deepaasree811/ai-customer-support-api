import { APICallError, RetryError } from "ai";

export function getStatus(error: unknown): number | undefined {
    if (RetryError.isInstance(error)) {
        return getStatus(error.lastError);
    }
    if (APICallError.isInstance(error)) {
        return error.statusCode;
    }
    return undefined;
}

export function isUnreachable(error: unknown): boolean {
    if (RetryError.isInstance(error)) {
        return isUnreachable(error.lastError);
    }
    if (APICallError.isInstance(error)) {
        return error.statusCode === undefined;
    }
    return error instanceof Error && error.message.includes("fetch failed");
}