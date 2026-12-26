# Design

## Context

`connect_and_migrate` in `server/src/database.rs` opens a pool, refuses a newer schema and calls `MIGRATOR.run(&pool)`. The migrator of sqlx 0.9.1 then does the following on one connection:

1. It takes an advisory lock of the session, whose key derives from the name of the database.
2. It creates `_sqlx_migrations` if that table is missing, and it checks the history.
3. It runs each pending migration together with its history entry in a transaction, which it commits.
4. It releases the lock. After an error it does not, so the lock ends with the connection.

If the connection is already inside a transaction, sqlx turns the transaction of each migration into a savepoint. So the migrator can run unchanged inside an outer transaction.

No file in `server/migrations/` carries the marker `-- no-transaction` or a statement that PostgreSQL refuses in a transaction. The tests in `server/src/database.rs` already migrate empty databases and databases of older versions with data through `connect_and_migrate`, so they also prove that the existing migrations work in one transaction.

## Goals / Non-Goals

**Goals:**

- All or nothing for the pending migrations of one start, including the creation of `_sqlx_migrations`.
- The guarantee holds for later releases too.
- An operator sees in the log that a start waits for another instance.

**Non-Goals:**

- A way back after an update whose migrations succeeded. Issue #413 decides it. This includes a start that `serve` refuses after the commit, for example because of an invalid setting in the database or unusable mail server settings. The operator corrects the setting and starts the new release again.
- Down migrations, a backup by Adunata or a setting for the behavior.
- A limit for the wait for the lock or a setting for it.
- A change to exit statuses or to `connect_to_current_schema`.

## Decisions

### An update needs no backup

The issue decides this. Adunata keeps the database intact by itself, so the guide neither asks for a backup nor recommends one.

### One outer transaction around the migrator of sqlx

`connect_and_migrate` begins a transaction on one connection, runs the migrator on it and commits. A failure before the commit becomes `StartupError::Migration`. A lost connection or a killed process before the commit makes PostgreSQL roll back.

Rejected alternatives:

- An own loop over the migrations. It would repeat the checks of the history that sqlx already does.
- Reverting applied migrations after a failure. It needs a down migration for each migration and does not run when the connection is lost.
- A copy of the database before each update. It needs more rights and space and does what the transaction does for free.

### A commit without an answer is no failed migration

If the connection breaks off during the commit, nobody can tell from the error whether PostgreSQL applied it. The message `a migration failed` would then send the operator back to the older release, although the database may already be migrated. So such an error becomes `StartupError::UnconfirmedCommit`. Its message says that the database holds either all migrations or none and asks for another start of the same release, which applies them if they are missing. The exit status is 75 for every cause, because another start is what helps.

One rule separates this case from a commit that PostgreSQL refused. The commit is refused only if PostgreSQL answered with an error and the session still answers within five seconds after it. Every other error leaves the outcome open. PostgreSQL goes on with a session only after it has rolled the transaction back. If it cannot roll back because the commit is already written, it ends the session with a PANIC. A shutdown, a crash and a lost connection end the session too. The rule therefore needs no list of error codes. A deferred constraint that fails, a full disk and a `statement_timeout` during the deferred checks are failed migrations that change nothing, and they keep the exit status of their cause.

After an error of the commit, `connect_and_migrate` therefore sends one `ping` on the same connection. Without the limit of five seconds, a network that drops packets could hold back the log entry and the exit for minutes. The `ping` also carries a rollback that sqlx queues after the refused commit. PostgreSQL answers it with the warning `there is no transaction in progress`, which would mislead the operator, so nothing that sqlx logs during the `ping` reaches the log. If the session ends for another reason right after a refusal, the outcome counts as open although nothing was applied. That costs one more start and never a wrong claim.

The rule assumes that an answer to the `ping` comes from the session that ran the commit. A proxy that loses this session, keeps the connection to Adunata and answers the `ping` itself or through another session would break it. No proxy was checked for this.

Rejected alternatives:

- A new connection that reads the history after the error. The database is often unreachable at that moment, and the next start does the same.
- A decision by the error code. The same code can come before and after the commit is written, so each list has gaps.
- A decision by the severity of the error. A proxy between Adunata and PostgreSQL can report a lost server with the severity `ERROR`, and PostgreSQL can send an `ERROR` before the PANIC that follows a written commit.

### The lock is held until after the commit

Inside the outer transaction the migrator would release its lock before the commit. A second instance could then read the old history and apply the same migrations again. So `connect_and_migrate` takes the same lock itself with `Migrate::lock` before it begins the transaction. PostgreSQL counts the locks of a session, so the release by the migrator leaves the outer one in place. Taking it before the transaction also means that the history is read after the wait at every isolation level.

The connection that migrated is marked with `close_on_drop`, so it is closed on success and on failure and never returns to the pool. That ends every lock it holds on each path.

A transaction lock with a key of our own was rejected, because an older release that starts at the same time waits only for the key of sqlx.

### The version is checked under the lock

The history of an update stays invisible until its commit. An older release that starts meanwhile would pass a check before the lock, wait, and then report a failed migration, although none failed. So `connect_and_migrate` calls `refuse_newer_schema` only once it holds the lock, on the connection that holds it. The migration therefore needs no second connection. The later steps of `serve` still use several at once. A second check before the lock was rejected, because the one under the lock covers every case.

### PostgreSQL says whether the lock is held

`Migrate::lock` waits without a sign. `connect_and_migrate` therefore asks first with `pg_try_advisory_lock`, which answers at once and never waits. If the answer is no, another session holds the lock and `serve` logs one line. Then it calls `Migrate::lock` in both cases. If the answer was yes, the session already holds the lock and gets it a second time without a wait. PostgreSQL gives the answer and the lock in one step, so the line is neither missing nor written without a reason. No timer is involved, and PostgreSQL logs no error.

The question needs the key of the lock, and sqlx keeps its calculation private. So Adunata repeats it, a CRC-32 of the name of the database times a constant, with the crate `crc` that sqlx uses for it. The lock that protects the migrations stays the one that `Migrate::lock` takes. If a new version of sqlx changed the key, the protection would hold and only the line would be missing. The test of the waiting start then fails, because it holds the lock through sqlx and expects the line.

The line has the level `info`, because a wait is normal when two instances start together. Adunata sets no limit for the wait. A `lock_timeout` or `statement_timeout` that the operator set for the database or its user still ends it.

Rejected alternatives:

- A first attempt with a `lock_timeout` of one millisecond. It needs no key, but each start that waits leaves an error in the log of PostgreSQL, and a test cannot tell the attempt from the wait.
- A look into `pg_locks` before the lock. Another session can take or release the lock between the look and the attempt, so the line could be missing or wrong.
- A timer beside the attempt. A slow connection would write the line without a wait.
- The function `crc32` of PostgreSQL instead of the crate. It exists only from PostgreSQL 18 on, and the installation guide uses 17.

### No migration outside the transaction

This answers the open question of the issue. A migration that PostgreSQL cannot run inside a transaction is not allowed, because a single one would break the guarantee for its update. Inside the outer transaction, the marker `-- no-transaction` has no effect and PostgreSQL refuses such a statement, so every test that migrates would fail. A migration that commits by itself fails too, because its savepoint is gone. A unit test also checks that no embedded migration carries the marker and names the offending versions, so the author sees the reason and not only an SQL error.

A check at runtime was rejected, because the migrations are fixed when the binary is built.

### A migrator as parameter for the tests

The part that locks, runs and commits takes the migrator as a parameter. `connect_and_migrate` passes `MIGRATOR`. A test passes the migrations of `MIGRATOR` plus two more, of which the last fails. This release then plays the older release that starts again.

### Architecture documentation

- Section 8, [Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations): the pending migrations of one start share a transaction, a failure while they run leaves the database unchanged, the older release starts again, no migration may leave the transaction, and why. It names the deferred constraint and the reach of a `SET` from the risks below, because they follow from the shared transaction. The statements for the deferred constraint are an instruction, so they live in `CONTRIBUTING.md`. It says that a start that waits for the lock logs it. The restored backup stays the way back only after an update that applied migrations, because a release without new migrations leaves the history as the older one knows it.
- Section 10, [Operability](../../../../docs/arc42/10-quality-requirements.md#operability): a new scenario for a failed update that names its test and says that no check covers the exit of `serve`.

No decision needs a record. Section 8 holds the subject of the transaction, the lock and the rule for migrations, and none of them changes an existing record. The parameter for the tests is no architecture.

## Risks / Trade-offs

- [The connection can break off after PostgreSQL has processed the commit, so the start fails although the update is applied] → The documents promise the unchanged database only for a failure while the migrations run. Message and guide name this case and ask for another start of the new release, which finds nothing left to apply.
- [A release without this change checks the version only before it waits. If it waits for a newer one, it does not name both versions] → sqlx then refuses the unknown migration in the history. That release also exits with status 65 and changes nothing. Only its message differs, and no later release can change it.
- [The connection that migrated closes in the background, so a start right after it can log a wait although the migrations are done] → The wait ends once the connection is closed. A close that `serve` awaits has no time limit and could hold up the start.
- [The locks of all migrations last until the commit, so a long update blocks other sessions longer] → Adunata accepts no requests before the migrations are done, and the older release is stopped during an update.
- [A later migration of the same update cannot use some results of an earlier one, such as a new value of an enum type] → The schema has no enum types, and the tests that migrate an empty database fail for such a pair.
- [A deferred constraint is checked only at the commit, so PostgreSQL refuses to alter a table whose rows an earlier migration of the same update changed under such a constraint. `sections_position_unique` is the only one] → No migration changes rows of that table. One that does can run `SET CONSTRAINTS roster.sections_position_unique IMMEDIATE` right after the change and before a statement that alters the table, which checks the rows, and then the same with `DEFERRED`. Without the second statement, and with `ALL`, the setting would last for the later migrations of the update.
- [A `SET` in a migration lasts until the commit and so reaches the later migrations of the same update] → Section 8 tells the author of a migration.
- [A large index cannot be built with `CONCURRENTLY`] → Accepted. The service is down during an update anyway.
