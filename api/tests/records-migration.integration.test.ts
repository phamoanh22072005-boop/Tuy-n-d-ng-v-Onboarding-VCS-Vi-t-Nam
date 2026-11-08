import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { migrateRecords, recordColumns } from "../database/migrate-records.mjs";
import { recordTable, recordTables } from "../database/record-tables.mjs";

// Explicit opt-in, independent credentials, never load the application's .env.
// The only schema touched is a randomly named disposable schema created here.
test("isolated MySQL migration preserves rows, resumes, rejects conflicts and enforces identities", {
  skip: !process.env.MIGRATION_TEST_MYSQL_URL,
}, async () => {
  const conn = await mysql.createConnection(process.env.MIGRATION_TEST_MYSQL_URL!);
  const schema = `vcs_split_test_${randomUUID().replaceAll("-", "")}`;
  try {
    await conn.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4`);
    await conn.query(`USE \`${schema}\``);
    await conn.query("CREATE TABLE users (id INT PRIMARY KEY) ENGINE=InnoDB");
    await migrateRecords(conn); // Fresh installation creates all tables and an empty read view.
    assert.equal((await conn.query<any[]>("SELECT * FROM records"))[0].length, 0);
    await conn.query("DROP VIEW records");
    await conn.query(`CREATE TABLE records (
      id CHAR(36) PRIMARY KEY,code VARCHAR(40) NOT NULL UNIQUE,module VARCHAR(40) NOT NULL,data JSON NOT NULL,
      status VARCHAR(80) NOT NULL,created_by INT NULL,version INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    await conn.execute("INSERT INTO records(id,code,module,data,status) VALUES('unknown','UNKNOWN','unknown','{}','draft')");
    await assert.rejects(migrateRecords(conn), /Unknown persisted/);
    await conn.execute("DELETE FROM records WHERE id='unknown'");
    for (const module of Object.keys(recordTables))
      await conn.execute("INSERT INTO records VALUES(?,?,?,?,'Đang sử dụng',NULL,7,'2026-01-02 03:04:05','2026-02-03 04:05:06')", [module, `CODE-${module}`, module, JSON.stringify({ name: "Tiếng Việt", nested: [null, 0, false] })]);
    const [before] = await conn.query(`SELECT ${recordColumns} FROM records ORDER BY id`);
    await migrateRecords(conn);
    const [after] = await conn.query(`SELECT ${recordColumns} FROM records ORDER BY id`);
    assert.deepEqual(after, before);
    await migrateRecords(conn);
    assert.deepEqual((await conn.query(`SELECT ${recordColumns} FROM records ORDER BY id`))[0], before);
    await assert.rejects(conn.query("UPDATE records SET version=8 WHERE id='candidates'"));
    await assert.rejects(conn.query("INSERT INTO offers(id,code,data,status) VALUES('candidates','NEW','{}','draft')"));
    await assert.rejects(conn.query("INSERT INTO offers(id,code,data,status) VALUES('new','CODE-candidates','{}','draft')"));
    await assert.rejects(conn.query("INSERT INTO offers(id,code,module,data,status) VALUES('new','NEW','candidates','{}','draft')"));
    await conn.beginTransaction();
    await conn.query("INSERT INTO candidates(id,code,data,status) VALUES('rollback','ROLLBACK','{}','draft')");
    await conn.rollback();
    assert.equal((await conn.query<any[]>("SELECT * FROM record_identities WHERE id='rollback'"))[0].length, 0);
    await conn.query("UPDATE candidates SET code='CHANGED',version=version+1 WHERE id='candidates' AND version=7");
    assert.equal((await conn.query<any[]>("SELECT code FROM record_identities WHERE id='candidates'"))[0][0].code, "CHANGED");
    await conn.query("DELETE FROM candidates WHERE id='candidates'");
    assert.equal((await conn.query<any[]>("SELECT * FROM record_identities WHERE id='candidates'"))[0].length, 0);
    await conn.query("INSERT INTO candidates(id,code,data,status) VALUES('candidates','CHANGED','{}','draft')");
    // Simulate interruption immediately after the rename, before view creation.
    await conn.query("DROP VIEW records");
    await assert.rejects(migrateRecords(conn), /verification failed/); // changed physical data is not silently overwritten
    for (const module of Object.keys(recordTables)) await conn.query(`DELETE FROM ${recordTable(module)}`);
    await migrateRecords(conn);
    assert.deepEqual((await conn.query(`SELECT ${recordColumns} FROM records ORDER BY id`))[0], before);
  } finally {
    await conn.query(`DROP DATABASE IF EXISTS \`${schema}\``);
    await conn.end();
  }
});
