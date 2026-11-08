# Physical business tables

Business records now live in 14 InnoDB tables. The JSON payload and existing
metadata, versions, timestamps and creator references are preserved.

| Module | Physical table |
| --- | --- |
| plans | recruitment_plans |
| candidates | candidates |
| interviews | interviews |
| evaluations | evaluations |
| offers | offers |
| onboarding | onboarding |
| employeeFiles | employee_files |
| proposals | recruitment_proposals |
| positions | positions |
| jobDescriptions | job_descriptions |
| tests | recruitment_tests |
| jobs | job_postings |
| documents | documents |
| permissions | permission_profiles |

Users continue to use `users`. `records` is a non-updatable `UNION ALL` view for
cross-module reads and ID lookups. Write and locking SQL must select the physical
table explicitly; dynamic modules use `recordTable()` from
`api/database/record-tables.mjs`. There is no SQL rewriting layer.

`record_identities` and transactional insert/update/delete triggers enforce global
ID/code uniqueness. IDs and module identity cannot be changed. Direct maintenance
writes must use physical tables and must not bypass triggers (for example with
TRUNCATE). Application optimistic versions and transaction/lock ordering remain
in their existing services.

## Migration

Stop all application instances, workers and maintenance writers first. Back up the
database and ensure the database account has CREATE TABLE, CREATE VIEW, TRIGGER,
ALTER/RENAME and ordinary data privileges. From the project root run:

```sh
npm run db:init
```

If MySQL has binary logging enabled, installing triggers may additionally require
an administrative account (`ER_BINLOG_CREATE_ROUTINE_NEED_SUPER`). Run the initial
migration with the database administrator's credentials for that command only;
keep the application's normal runtime account unchanged. Subsequent starts reuse
the installed triggers and do not need to recreate them.

Setup runs the same initializer for existing installations, and API startup invokes
the idempotent migration before listening or starting its worker. The migration
uses a database-scoped advisory lock to serialize migration invocations; this does
not stop old application versions from writing, so stopping writers is required.

Unknown legacy modules are rejected before any tables are created. Rows are copied
without changing values, with exact per-column comparisons and per-module counts
before committing. The original table becomes `records_legacy_backup`, which is
retained. Partial copies are checked rather than overwritten, and an interruption
between rename and view creation resumes from that backup. MySQL DDL implicitly
commits: a failure can leave empty tables/triggers installed, while the original
source remains available. Resolve any reported conflict before retrying.

The backup is a migration-time snapshot, not a continuously synchronized replica.
To roll back before accepting new writes, stop the API, drop the `records` view,
and rename `records_legacy_backup` to `records`, then restore the previous application.
After accepting new writes, reconcile/export the physical-table changes before
rollback; simply renaming the old backup would lose those changes. Keep the split
tables and identity catalog until recovery has been reviewed.

## Backup and fresh-database restore

The recommended backup is a **full mysqldump containing schema, data, views and
triggers**, restored into a new, empty database while all application instances,
workers and maintenance writers are stopped. Include all tables, including
`record_identities` and `records_legacy_backup` if present, and the `records` view.
Do not initialize or migrate the destination before importing the dump.

For example, using MySQL client tools and replacing the host, user, database and
file names for your environment (commands below use a POSIX shell):

```sh
# Stop writers before taking the backup and keep them stopped through cutover.
mysqldump --host=SOURCE_HOST --user=BACKUP_USER --password \
  --single-transaction --quick --hex-blob --no-tablespaces \
  --set-gtid-purged=OFF --routines --events --triggers \
  --result-file=vcs-full.sql vcs_talent

# Use a fresh database name; CREATE DATABASE must fail if it already exists.
mysql --host=DEST_HOST --user=RESTORE_USER --password \
  --execute="CREATE DATABASE vcs_talent_restored CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql --host=DEST_HOST --user=RESTORE_USER --password \
  vcs_talent_restored < vcs-full.sql
```

Use a compatible MySQL version and accounts with the privileges needed to dump
and restore tables, views, triggers, routines and events. Review object DEFINERs
and any schema-qualified references for the destination; keep scheduled events
disabled during recovery so they cannot write before verification. Do not use
`--no-create-info`, `--skip-triggers`, `--force`, or `--databases` for this flow
(`--databases` embeds the source database selection rather than using the fresh
destination above). Preserve the dump's statement order: mysqldump emits each
table's trigger definitions **after that table's data**. In the empty destination,
business rows therefore load before their insert triggers exist, and the saved
identity catalog loads exactly once. View definitions and triggers are restored
by the same full dump; no application writes may run during the import.

**A data-only dump must not replay `record_identities` while business-table
triggers are active.** Business-row inserts already populate that catalog through
the triggers, so replaying catalog rows causes duplicate ID/code errors regardless
of which set loads first. `FOREIGN_KEY_CHECKS=0` and `DISABLE KEYS` do not disable
triggers or solve this conflict. Do not weaken the uniqueness triggers with
`INSERT IGNORE`, `REPLACE`, or duplicate-key updates. Data-only replay into an
initialized database is not the recommended recovery flow; use the full dump into
a fresh database instead.

If import fails, keep the destination offline and restart with another empty
database rather than replaying over a partially restored schema with active
triggers. Before pointing the API at the restored database, verify per-module row
counts and preserved data/versions against the backup, confirm `records` is the
read-only union view, confirm all identity triggers exist, and check that every
business row has the matching ID/module/code in `record_identities` with no extra
catalog rows. Only then configure the API to use the restored database and run
the normal initializer/startup before resuming writers.

## Verification

```sh
npm run typecheck --workspace @vcs/api
npm run test --workspace @vcs/api
```

The migration integration test is skipped by default. To run it, explicitly set
`MIGRATION_TEST_MYSQL_URL` to a test MySQL server account that can create/drop
databases, then run the API tests. It creates and drops only a randomly named
`vcs_split_test_*` schema, does not load the application `.env`, and checks unknown
modules, exact data preservation, retries, read-only view behavior, uniqueness,
transaction rollback, trigger updates/deletes and interrupted cutover recovery.
