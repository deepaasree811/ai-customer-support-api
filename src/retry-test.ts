import { ApiError } from "@google/genai";
import { withRetry } from "./retry.js";

let calls = 0;
const start = Date.now();

const result = await withRetry(async () => {
    calls++;
    console.log(`Attempt ${calls} at ${Date.now() - start} ms`);
    if (calls < 3) {
        throw new ApiError({ message: "fake overload", status: 503 });
    }
    return "success!";
});

console.log(`Result: ${result} after ${calls} attempts`);