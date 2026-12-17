import { Controller, Get, Inject } from '@nestjs/common';
import { desc } from 'drizzle-orm';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { monitors } from '../database/schema.js';

@Controller('monitors')
export class MonitorsController {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }) {}
  @Get() async list() {
    const rows = await this.connection.db.select().from(monitors).orderBy(desc(monitors.updatedAt));
    const now = Date.now();
    return rows.map((monitor) => ({ ...monitor, online: monitor.lastSeenAt !== null && now - monitor.lastSeenAt.getTime() < 10_000 }));
  }
}
