import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { entities } from './entities.js';

/**
 * `synchronize` creates/updates tables from the entities on start, so a reviewer only
 * runs `npm run setup`. A production app would use migrations instead (see README).
 */
export function createDataSource(db) {
  return new DataSource({
    type: 'postgres',
    host: db.host,
    port: db.port,
    username: db.username,
    password: db.password,
    database: db.database,
    entities,
    synchronize: true,
    logging: false,
  });
}
