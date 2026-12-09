import pg from 'pg';
import { config } from '../config.js';

/** Creates the application database if it does not exist yet (idempotent). */
const { database, ...connection } = config.db;
const client = new pg.Client({ ...connection, user: connection.username, database: 'postgres' });

try {
  await client.connect();
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
  if (rowCount) {
    console.log(`Database "${database}" already exists.`);
  } else {
    // Identifiers cannot be bound as parameters; the name is escaped by pg.
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(database)}`);
    console.log(`Database "${database}" created.`);
  }
} catch (err) {
  console.error(`Could not create database: ${err.message}`);
  console.error('Check DB_HOST / DB_PORT / DB_USER / DB_PASSWORD in backend/.env');
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
