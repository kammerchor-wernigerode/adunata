use sqlx::PgConnection;
use use_case::Failure;

pub async fn delete_rows(
    connection: &mut PgConnection,
    statements: &[&'static str],
    ids: &[i64],
) -> Result<u64, Failure> {
    let mut deleted = 0;
    for statement in statements {
        deleted += sqlx::query(*statement)
            .bind(ids)
            .execute(&mut *connection)
            .await?
            .rows_affected();
    }
    Ok(deleted)
}
