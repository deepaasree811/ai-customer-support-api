process.loadEnvFile();

function required(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is missing. Check your .env file.`);
    }
    return value;
}

export const env = {
    GEMINI_API_KEY: required("GEMINI_API_KEY"),
    DATABASE_URL: required("DATABASE_URL"),
    LLM_PROVIDER: process.env.LLM_PROVIDER ?? "gemini",
    GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.6-flash",
    OLLAMA_MODEL: process.env.OLLAMA_MODEL ?? "llama3.2:3b",
};