import { randomUUID } from "node:crypto";
import { pool } from "./db.js";
import { getHistory, saveMessage } from "./messages.js";

const conversationId = randomUUID();
console.log("Conversation:", conversationId);

await saveMessage(conversationId, "user", "Hi, I'm Priya.");
await saveMessage(conversationId, "model", "Hi Priya! How can I help you today?");
await saveMessage(conversationId, "user", "What's my name?");

const history = await getHistory("f5cfacb8-112a-4ae8-b48a-a24d6b020d27");
console.log(JSON.stringify(history, null, 2));

await pool.end();