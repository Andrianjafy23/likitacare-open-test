import { Global, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export const DATABASE = Symbol('DATABASE');

@Injectable()
export class DatabaseConnection implements OnApplicationShutdown {
  readonly pool: Pool;
  readonly db: AppDatabase;
  constructor(config: ConfigService) {
    const connectionString = config.get<string>('DATABASE_URL', 'postgresql://starter:starter@localhost:5432/starter');
    this.pool = new Pool({ connectionString, max: 10, application_name: 'vitals-api' });
    this.db = drizzle(this.pool, { schema });
  }
  async onApplicationShutdown(): Promise<void> { await this.pool.end(); }
}

@Global()
@Module({ providers: [DatabaseConnection, { provide: DATABASE, useExisting: DatabaseConnection }], exports: [DATABASE] })
export class DatabaseModule {}

export type AppDatabase = NodePgDatabase<typeof schema>;
