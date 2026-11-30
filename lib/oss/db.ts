import { neon } from "@neondatabase/serverless"

/**
 * Neon for the open-source site: install counts and update sign-ups.
 * Without DATABASE_URL (local dev, forks) writes are skipped and logged.
 */
const url = process.env.DATABASE_URL
export const sql = url ? neon(url) : null
