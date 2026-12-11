import type { ModelMessage } from "ai";
import { pool } from "./db.js";

export type Role = "user" | "model";

export async function saveMessage(
    conversationId: string,
    role: Role,
    text: string,
): Promise<void> {
    await pool.query(
        "INSERT INTO messages (conversation_id, role, text) VALUES ($1, $2, $3)",
        [conversationId, role, text],
    );
}

export async function getHistory(conversationId: string): Promise<ModelMessage[]> {
    const result = await pool.query<{ role: Role; text: string }>(
        "SELECT role, text FROM messages WHERE conversation_id = $1 ORDER BY id",
        [conversationId],
    );

    return result.rows.map((row) => ({
        role: row.role === "model" ? "assistant" : "user",
        content: row.text,
    }));
}