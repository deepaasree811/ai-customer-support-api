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
};