// Read-only audit-log growth snapshot; prints aggregate counts and storage only.
import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 6000, max: 1 });
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN READ ONLY');
    await client.query("SELECT set_config('app.current_is_platform_admin', 'true', true)");
    const result = await client.query(`
    SELECT count(*)::int AS rows,
      min(created_at) AS oldest, max(created_at) AS newest,
      pg_total_relation_size('audit_logs')::bigint AS total_bytes,
      pg_relation_size('audit_logs')::bigint AS table_bytes,
      pg_indexes_size('audit_logs')::bigint AS index_bytes,
      count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS last_30_days
    FROM audit_logs
  `);
    process.stdout.write(`${JSON.stringify(result.rows[0])}\n`);
    await client.query('COMMIT');
  } finally {
    client.release();
  }
} catch (error) {
  process.stderr.write(`Audit measurement failed: ${error.code || error.message}\n`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
