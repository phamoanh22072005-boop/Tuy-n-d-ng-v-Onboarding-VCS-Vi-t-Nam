import { recordTables, recordTable } from './record-tables.mjs';

export const recordColumns = 'id,code,module,data,status,created_by,version,created_at,updated_at';

// Run with all application writers stopped. DDL commits implicitly in MySQL;
// the original table is retained and a failed copy is safe to resume.
export async function migrateRecords(conn) {
  const [[lock]] = await conn.query("SELECT GET_LOCK(CONCAT(DATABASE(), ':physical-records'),60) acquired");
  if (Number(lock.acquired) !== 1) throw new Error('Could not acquire records migration lock');
  try {
    const [objects] = await conn.query("SELECT TABLE_NAME name,TABLE_TYPE type FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('records','records_legacy_backup')");
    const legacy = objects.find(row => row.name === 'records' && row.type === 'BASE TABLE');
    const backup = objects.find(row => row.name === 'records_legacy_backup');
    if (legacy && backup) throw new Error('Both records and records_legacy_backup exist; manual review required');
    // After a crash between RENAME and CREATE VIEW, resume from the backup.
    const source = legacy ? 'records' : (!objects.some(row => row.name === 'records') && backup ? 'records_legacy_backup' : undefined);
    if (source) {
      const [modules] = await conn.query(`SELECT DISTINCT module FROM ${source}`);
      for (const row of modules) recordTable(row.module); // Reject unknown modules before creating anything.
    }
    await conn.query(`CREATE TABLE IF NOT EXISTS record_identities (
      id CHAR(36) PRIMARY KEY, code VARCHAR(40) NOT NULL UNIQUE, module VARCHAR(40) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    for (const [module, name] of Object.entries(recordTables)) {
      const table = recordTable(module);
      await conn.query(`CREATE TABLE IF NOT EXISTS ${table} (
        id CHAR(36) PRIMARY KEY, code VARCHAR(40) NOT NULL UNIQUE,
        module VARCHAR(40) NOT NULL DEFAULT '${module}', data JSON NOT NULL,
        status VARCHAR(80) NOT NULL, created_by INT NULL, version INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id),
        INDEX idx_module_status (module,status), INDEX idx_creator (created_by)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      // Do not drop/recreate triggers on a running database. Install only missing
      // triggers; their writes participate in the caller's transaction.
      const [triggers] = await conn.query('SELECT TRIGGER_NAME name FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE() AND EVENT_OBJECT_TABLE=?', [name]);
      const install = async (suffix, sql) => {
        if (!triggers.some(row => row.name === `${name}_${suffix}`))
          await conn.query(`CREATE TRIGGER \`${name}_${suffix}\` ${sql}`);
      };
      await install('identity_insert', `BEFORE INSERT ON ${table} FOR EACH ROW BEGIN
        IF BINARY NEW.module <> BINARY '${module}' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Record module/table mismatch'; END IF;
        INSERT INTO record_identities(id,code,module) VALUES(NEW.id,NEW.code,NEW.module);
      END`);
      await install('identity_update', `BEFORE UPDATE ON ${table} FOR EACH ROW BEGIN
        IF BINARY NEW.id <> BINARY OLD.id OR BINARY NEW.module <> BINARY OLD.module THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Record identity/module is immutable';
        END IF;
        UPDATE record_identities SET code=NEW.code WHERE id=OLD.id;
      END`);
      await install('identity_delete', `AFTER DELETE ON ${table} FOR EACH ROW
        DELETE FROM record_identities WHERE id=OLD.id`);
    }
    if (source) {
      await conn.beginTransaction();
      try {
        for (const module of Object.keys(recordTables)) {
          const table = recordTable(module);
          // Copy only missing rows. Never overwrite conflicting pre-existing data.
          await conn.query(`INSERT INTO ${table} (${recordColumns}) SELECT ${recordColumns.split(',').map(c => `s.${c}`).join(',')} FROM ${source} s WHERE s.module=? AND NOT EXISTS (SELECT 1 FROM ${table} t WHERE t.id=s.id)`, [module]);
          const [[counts]] = await conn.query(`SELECT (SELECT COUNT(*) FROM ${source} WHERE module=?) old_count,(SELECT COUNT(*) FROM ${table}) new_count`, [module]);
          const [[diff]] = await conn.query(`SELECT COUNT(*) mismatches FROM ${source} s LEFT JOIN ${table} t ON t.id=s.id WHERE s.module=? AND NOT (${recordColumns.split(',').map(c => `BINARY s.${c} <=> BINARY t.${c}`).join(' AND ')})`, [module]);
          if (Number(counts.old_count) !== Number(counts.new_count) || Number(diff.mismatches))
            throw new Error(`Record migration verification failed: ${module}`);
        }
        await conn.commit();
      } catch (error) {
        await conn.rollback();
        throw error;
      }
      if (legacy) await conn.query('RENAME TABLE records TO records_legacy_backup');
    }
    // Fail closed if pre-existing physical rows were created without identities
    // (or were put in the wrong business table). Never silently bless drift.
    for (const module of Object.keys(recordTables)) {
      const [[invalid]] = await conn.query(`SELECT COUNT(*) invalid_count FROM ${recordTable(module)} t LEFT JOIN record_identities i ON i.id=t.id WHERE i.id IS NULL OR NOT (BINARY i.code <=> BINARY t.code) OR NOT (BINARY i.module <=> BINARY t.module) OR BINARY t.module <> BINARY ?`, [module]);
      if (Number(invalid.invalid_count)) throw new Error(`Record identity verification failed: ${module}`);
    }
    const [[orphans]] = await conn.query(`SELECT COUNT(*) orphan_count FROM record_identities i WHERE NOT EXISTS (${Object.keys(recordTables).map(module => `SELECT id FROM ${recordTable(module)} t WHERE t.id=i.id`).join(' UNION ALL ')})`);
    if (Number(orphans.orphan_count)) throw new Error('Orphan record identities; manual review required');
    // UNION ALL makes this a non-updatable view: accidental generic writes fail.
    await conn.query(`CREATE OR REPLACE VIEW records AS ${Object.keys(recordTables).map(module => `SELECT ${recordColumns} FROM ${recordTable(module)}`).join(' UNION ALL ')}`);
  } finally {
    await conn.query("SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':physical-records'))");
  }
}
