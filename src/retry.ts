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
