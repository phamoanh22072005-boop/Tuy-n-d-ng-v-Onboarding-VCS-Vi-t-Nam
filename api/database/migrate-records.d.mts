import type { Connection } from 'mysql2/promise';
export const recordColumns: string;
export function migrateRecords(conn: Connection): Promise<void>;
