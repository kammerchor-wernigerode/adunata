mod integration {
    mod own_schema {
        use sqlx::PgPool;

        use crate::database::testing::{FreshDatabase, fresh_database, update_to_next_release};

        struct Transition {
            older: &'static str,
            expand: &'static str,
            contract: &'static str,
        }

        impl Transition {
            async fn expanded(&self, rows_before: &'static str) -> FreshDatabase {
                let database = fresh_database().await;
                let pool = database.pool();
                update_to_next_release(&pool, &[self.older]).await;
                run(&pool, rows_before).await;
                update_to_next_release(&pool, &[self.older, self.expand]).await;
                database
            }

            async fn contract(&self, pool: &PgPool) {
                update_to_next_release(pool, &[self.older, self.expand, self.contract]).await;
            }
        }

        async fn run(pool: &PgPool, statement: &'static str) {
            attempt(pool, statement)
                .await
                .unwrap_or_else(|error| panic!("{statement}: {error}"));
        }

        async fn attempt(pool: &PgPool, statement: &'static str) -> Result<(), sqlx::Error> {
            sqlx::raw_sql(statement).execute(pool).await.map(|_| ())
        }

        async fn refusal(pool: &PgPool, statement: &'static str) -> String {
            let error = attempt(pool, statement)
                .await
                .expect_err("statement must be refused");
            let code = error
                .as_database_error()
                .and_then(sqlx::error::DatabaseError::code);
            code.expect("PostgreSQL must refuse the statement")
                .into_owned()
        }

        async fn text(pool: &PgPool, query: &'static str) -> Option<String> {
            sqlx::query_scalar(query).fetch_one(pool).await.unwrap()
        }

        const UNDEFINED_COLUMN: &str = "42703";
        const UNDEFINED_TABLE: &str = "42P01";
        const UNIQUE_VIOLATION: &str = "23505";
        const CHECK_VIOLATION: &str = "23514";
        const NOT_NULL_VIOLATION: &str = "23502";
        const FOREIGN_KEY_VIOLATION: &str = "23503";

        #[tokio::test]
        async fn renamed_column_holds_what_either_release_writes() {
            let rename = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY, nick TEXT DEFAULT gen_random_uuid()::text UNIQUE CHECK (nick <> ''), active BOOLEAN NOT NULL DEFAULT true); CREATE INDEX members_lower_nick ON example.members (lower(nick));",
                expand: include_str!("migration_patterns/rename_column_expand.sql"),
                contract: include_str!("migration_patterns/rename_column_contract.sql"),
            };
            let database = rename
                .expanded("INSERT INTO example.members (id, nick) VALUES (1, 'Ada'), (2, NULL)")
                .await;
            let pool = database.pool();
            let nick = "SELECT string_agg(coalesce(nick, 'null'), ' ' ORDER BY id) FROM example.members WHERE id < 100";
            let nickname = "SELECT string_agg(coalesce(nickname, 'null'), ' ' ORDER BY id) FROM example.members WHERE id < 100";
            for (statement, expected) in [
                ("SELECT 1", "Ada null"),
                (
                    "INSERT INTO example.members (id, nick) VALUES (3, 'Bo'), (4, NULL)",
                    "Ada null Bo null",
                ),
                (
                    "INSERT INTO example.members (id, nickname) VALUES (5, 'Cy')",
                    "Ada null Bo null Cy",
                ),
                (
                    "UPDATE example.members SET nick = 'Abe' WHERE id = 1",
                    "Abe null Bo null Cy",
                ),
                (
                    "UPDATE example.members SET nickname = 'Bea' WHERE id = 3",
                    "Abe null Bea null Cy",
                ),
                (
                    "UPDATE example.members SET nick = NULL WHERE id = 1",
                    "null null Bea null Cy",
                ),
                (
                    "UPDATE example.members SET nickname = NULL WHERE id = 3",
                    "null null null null Cy",
                ),
                (
                    "INSERT INTO example.members (id, nick) VALUES (6, 'Cy') ON CONFLICT (nick) DO UPDATE SET nick = 'Cleo'",
                    "null null null null Cleo",
                ),
                (
                    "INSERT INTO example.members (id, nickname) VALUES (6, 'Cleo') ON CONFLICT (nickname) DO UPDATE SET nickname = 'Cara'",
                    "null null null null Cara",
                ),
                (
                    "UPDATE example.members SET active = false",
                    "null null null null Cara",
                ),
            ] {
                run(&pool, statement).await;
                assert_eq!(
                    text(&pool, nick).await.as_deref(),
                    Some(expected),
                    "{statement}"
                );
                assert_eq!(
                    text(&pool, nickname).await.as_deref(),
                    Some(expected),
                    "{statement}"
                );
            }
            run(&pool, "INSERT INTO example.members (id) VALUES (100)").await;
            let generated = "SELECT nickname FROM example.members WHERE id = 100";
            assert!(text(&pool, generated).await.is_some());

            rename.contract(&pool).await;

            assert_eq!(
                text(&pool, nickname).await.as_deref(),
                Some("null null null null Cara")
            );
            run(&pool, "INSERT INTO example.members (id) VALUES (101)").await;
            let generated = "SELECT nickname FROM example.members WHERE id = 101";
            assert!(text(&pool, generated).await.is_some());
            let repeated = "INSERT INTO example.members (id, nickname) VALUES (102, 'Cara')";
            assert_eq!(refusal(&pool, repeated).await, UNIQUE_VIOLATION);
            let empty = "INSERT INTO example.members (id, nickname) VALUES (102, '')";
            assert_eq!(refusal(&pool, empty).await, CHECK_VIOLATION);
            let indexes = "SELECT string_agg(indexname, ' ' ORDER BY indexname) FROM pg_indexes WHERE schemaname = 'example'";
            assert_eq!(
                text(&pool, indexes).await.as_deref(),
                Some("members_lower_nickname members_nickname_key members_pkey")
            );
        }

        #[tokio::test]
        async fn split_column_keeps_what_the_newer_release_stored() {
            let split = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY, name TEXT, active BOOLEAN NOT NULL DEFAULT true);",
                expand: include_str!("migration_patterns/split_column_expand.sql"),
                contract: include_str!("migration_patterns/split_column_contract.sql"),
            };
            let database = split
                .expanded("INSERT INTO example.members (id, name) VALUES (1, 'Clara Schumann'), (2, 'Hildegard'), (3, NULL), (4, '')")
                .await;
            let pool = database.pool();
            let name =
                "SELECT string_agg(coalesce(name, 'null'), '|' ORDER BY id) FROM example.members";
            let parts = "SELECT string_agg(coalesce(first_name, 'null') || '+' || coalesce(last_name, 'null'), '|' ORDER BY id) FROM example.members";
            for (statement, expected_name, expected_parts) in [
                (
                    "SELECT 1",
                    "Clara Schumann|Hildegard|null|",
                    "Clara+Schumann|Hildegard+null|null+null|+null",
                ),
                (
                    "DELETE FROM example.members WHERE id > 1; INSERT INTO example.members (id, name) VALUES (2, 'Hildegard'), (3, NULL)",
                    "Clara Schumann|Hildegard|null",
                    "Clara+Schumann|Hildegard+null|null+null",
                ),
                (
                    "UPDATE example.members SET name = 'Fanny Hensel' WHERE id = 2",
                    "Clara Schumann|Fanny Hensel|null",
                    "Clara+Schumann|Fanny+Hensel|null+null",
                ),
                (
                    "INSERT INTO example.members (id, first_name, last_name) VALUES (4, 'Anna Magdalena', 'Bach')",
                    "Clara Schumann|Fanny Hensel|null|Anna Magdalena Bach",
                    "Clara+Schumann|Fanny+Hensel|null+null|Anna Magdalena+Bach",
                ),
                (
                    "UPDATE example.members SET active = false, name = name",
                    "Clara Schumann|Fanny Hensel|null|Anna Magdalena Bach",
                    "Clara+Schumann|Fanny+Hensel|null+null|Anna Magdalena+Bach",
                ),
                (
                    "UPDATE example.members SET name = 'Clara Wieck' WHERE id = 1; UPDATE example.members SET name = NULL WHERE id = 2",
                    "Clara Wieck|null|null|Anna Magdalena Bach",
                    "Clara+Wieck|null+null|null+null|Anna Magdalena+Bach",
                ),
                (
                    "UPDATE example.members SET last_name = NULL WHERE id = 1; UPDATE example.members SET first_name = 'Ethel', last_name = 'Smyth' WHERE id = 3",
                    "Clara|null|Ethel Smyth|Anna Magdalena Bach",
                    "Clara+null|null+null|Ethel+Smyth|Anna Magdalena+Bach",
                ),
                (
                    "INSERT INTO example.members (id, name) VALUES (1, 'unused') ON CONFLICT (id) DO UPDATE SET name = 'Amy Beach'; INSERT INTO example.members (id, first_name, last_name) VALUES (2, 'Lili', 'Boulanger') ON CONFLICT (id) DO UPDATE SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name",
                    "Amy Beach|Lili Boulanger|Ethel Smyth|Anna Magdalena Bach",
                    "Amy+Beach|Lili+Boulanger|Ethel+Smyth|Anna Magdalena+Bach",
                ),
            ] {
                run(&pool, statement).await;
                assert_eq!(
                    text(&pool, name).await.as_deref(),
                    Some(expected_name),
                    "{statement}"
                );
                assert_eq!(
                    text(&pool, parts).await.as_deref(),
                    Some(expected_parts),
                    "{statement}"
                );
            }

            split.contract(&pool).await;

            run(
                &pool,
                "UPDATE example.members SET last_name = 'Smith' WHERE id = 3",
            )
            .await;
            assert_eq!(
                text(&pool, parts).await.as_deref(),
                Some("Amy+Beach|Lili+Boulanger|Ethel+Smith|Anna Magdalena+Bach")
            );
            assert_eq!(refusal(&pool, name).await, UNDEFINED_COLUMN);
        }

        #[tokio::test]
        async fn removed_column_still_has_a_value_for_the_older_release() {
            let removal = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY, number TEXT NOT NULL UNIQUE);",
                expand: include_str!("migration_patterns/remove_column_expand.sql"),
                contract: include_str!("migration_patterns/remove_column_contract.sql"),
            };
            let database = removal
                .expanded("INSERT INTO example.members (id, number) VALUES (1, 'A1')")
                .await;
            let pool = database.pool();
            run(&pool, "INSERT INTO example.members (id) VALUES (2), (3)").await;
            run(&pool, "INSERT INTO example.members (id, number) VALUES (4, 'A1') ON CONFLICT (number) DO UPDATE SET number = 'A2'").await;
            assert_eq!(
                text(
                    &pool,
                    "SELECT number FROM example.members WHERE id = 1 AND 3 = (SELECT count(DISTINCT number) FROM example.members)"
                )
                .await
                .as_deref(),
                Some("A2")
            );

            removal.contract(&pool).await;

            run(&pool, "INSERT INTO example.members (id) VALUES (4)").await;
            let old_column = "SELECT number FROM example.members";
            assert_eq!(refusal(&pool, old_column).await, UNDEFINED_COLUMN);
        }

        #[tokio::test]
        async fn removed_table_lets_the_newer_release_delete_a_member() {
            let removal = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY); CREATE TABLE example.keys (member_id BIGINT PRIMARY KEY REFERENCES example.members);",
                expand: include_str!("migration_patterns/remove_table_expand.sql"),
                contract: include_str!("migration_patterns/remove_table_contract.sql"),
            };
            let database = removal
                .expanded("INSERT INTO example.members (id) VALUES (1), (2); INSERT INTO example.keys (member_id) VALUES (1), (2)")
                .await;
            let pool = database.pool();
            run(&pool, "DELETE FROM example.members WHERE id = 1").await;
            let left = "SELECT string_agg(member_id::text, ' ') FROM example.keys";
            assert_eq!(text(&pool, left).await.as_deref(), Some("2"));

            removal.contract(&pool).await;

            run(&pool, "DELETE FROM example.members WHERE id = 2").await;
            assert_eq!(refusal(&pool, left).await, UNDEFINED_TABLE);
        }

        #[tokio::test]
        async fn required_value_replaces_a_null_of_the_older_release() {
            let requirement = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY, language TEXT);",
                expand: include_str!("migration_patterns/require_value_expand.sql"),
                contract: include_str!("migration_patterns/require_value_contract.sql"),
            };
            let database = requirement
                .expanded("INSERT INTO example.members (id, language) VALUES (1, NULL), (2, 'de')")
                .await;
            let pool = database.pool();
            run(&pool, "INSERT INTO example.members (id) VALUES (3)").await;
            run(
                &pool,
                "UPDATE example.members SET language = NULL WHERE id = 2",
            )
            .await;
            run(&pool, "INSERT INTO example.members (id, language) VALUES (3, 'de') ON CONFLICT (id) DO UPDATE SET language = EXCLUDED.language").await;
            let languages = "SELECT string_agg(language, ' ' ORDER BY id) FROM example.members";
            assert_eq!(text(&pool, languages).await.as_deref(), Some("en en de"));

            requirement.contract(&pool).await;

            let without_a_language = "INSERT INTO example.members (id) VALUES (4)";
            assert_eq!(refusal(&pool, without_a_language).await, NOT_NULL_VIOLATION);
        }

        #[tokio::test]
        async fn new_table_lets_the_older_release_delete_a_member() {
            let addition = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY);",
                expand: include_str!("migration_patterns/new_table_expand.sql"),
                contract: include_str!("migration_patterns/new_table_contract.sql"),
            };
            let database = addition
                .expanded("INSERT INTO example.members (id) VALUES (1), (2)")
                .await;
            let pool = database.pool();
            run(&pool, "WITH allergy AS (INSERT INTO example.allergies (member_id, name) VALUES (1, 'nuts'), (2, 'milk') RETURNING id) INSERT INTO example.allergy_notes (allergy_id, note) SELECT id, 'severe' FROM allergy").await;
            run(&pool, "DELETE FROM example.members WHERE id = 1").await;
            let left = "SELECT string_agg(name || ' ' || note, ' ') FROM example.allergies JOIN example.allergy_notes ON allergy_id = id";
            assert_eq!(text(&pool, left).await.as_deref(), Some("milk severe"));

            addition.contract(&pool).await;

            for forgotten_receiver in [
                "DELETE FROM example.members WHERE id = 2",
                "DELETE FROM example.allergies",
            ] {
                assert_eq!(
                    refusal(&pool, forgotten_receiver).await,
                    FOREIGN_KEY_VIOLATION
                );
            }
            assert_eq!(text(&pool, left).await.as_deref(), Some("milk severe"));
        }

        #[tokio::test]
        async fn new_reference_becomes_empty_when_the_older_release_deletes_its_target() {
            let addition = Transition {
                older: "CREATE SCHEMA example; CREATE TABLE example.members (id BIGINT PRIMARY KEY); CREATE TABLE example.rides (id BIGINT PRIMARY KEY);",
                expand: include_str!("migration_patterns/new_reference_expand.sql"),
                contract: include_str!("migration_patterns/new_reference_contract.sql"),
            };
            let database = addition
                .expanded("INSERT INTO example.members (id) VALUES (1), (2); INSERT INTO example.rides (id) VALUES (1)")
                .await;
            let pool = database.pool();
            run(
                &pool,
                "INSERT INTO example.rides (id, driver_id) VALUES (2, 1), (3, 2)",
            )
            .await;
            run(&pool, "DELETE FROM example.members WHERE id = 1").await;
            let drivers = "SELECT string_agg(coalesce(driver_id::text, 'null'), ' ' ORDER BY id) FROM example.rides";
            assert_eq!(text(&pool, drivers).await.as_deref(), Some("null null 2"));

            addition.contract(&pool).await;

            let forgotten_receiver = "DELETE FROM example.members WHERE id = 2";
            assert_eq!(
                refusal(&pool, forgotten_receiver).await,
                FOREIGN_KEY_VIOLATION
            );
        }
    }
}
