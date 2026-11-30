import { pool } from "./db.js";

const result = await pool.query(
    "SELECT current_user, current_database(), now() AS server_time",
);
console.log("Connected:", result.rows[0]);

const tables = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
);
console.log("Tables:", tables.rows);

await pool.end();