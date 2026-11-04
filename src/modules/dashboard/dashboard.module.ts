import { Module } from '@nestjs/common';
import { Controller, Get, Injectable, UseGuards } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminGuard } from '../contacts/admin.guard';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class DashboardService {
  constructor(private readonly db: DatabaseService) {}

  async summary() {
    const [totals, countries, stages, attention, pipeline] = await Promise.all([
      this.db.query(`SELECT
        (SELECT COUNT(*)::int FROM students) AS students,
        (SELECT COUNT(*)::int FROM enquiries WHERE status IN ('New', 'In Progress')) AS active_enquiries,
        (SELECT COUNT(*)::int FROM enquiries WHERE status = 'New') AS new_enquiries,
        (SELECT COUNT(*)::int FROM enquiries WHERE status = 'Replied') AS replied_enquiries,
        (SELECT COUNT(*)::int FROM contacts WHERE NOT replied) AS pending_contacts,
        (SELECT COUNT(*)::int FROM contacts) AS total_contacts`),
      this.db.query(`SELECT COALESCE(NULLIF(TRIM(country), ''), 'Not specified') AS country, COUNT(*)::int AS count FROM students GROUP BY 1 ORDER BY count DESC, country`),
      this.db.query(`SELECT status, COUNT(*)::int AS count FROM enquiries GROUP BY status`),
      this.db.query(`SELECT * FROM (
        SELECT 'enquiry' AS type, id, name, preferred_country AS detail, status, created_at FROM enquiries WHERE status = 'New'
        UNION ALL
        SELECT 'contact' AS type, id, name, COALESCE(NULLIF(subject, ''), 'General inquiry') AS detail, 'Pending reply' AS status, created_at FROM contacts WHERE NOT replied
      ) AS pending ORDER BY created_at ASC, type, id LIMIT 6`),
      this.db.query(`SELECT id, name, preferred_country, preferred_college, status, created_at, updated_at FROM (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY status ORDER BY updated_at DESC, id DESC) AS position FROM enquiries
      ) AS ranked WHERE position <= 3 ORDER BY updated_at DESC, id DESC`),
    ]);
    const stats = totals.rows[0];
    const stageNames = ['New', 'In Progress', 'Replied'];
    return {
      generated_at: new Date().toISOString(),
      stats,
      destinations: countries.rows.map((country) => ({ ...country, percentage: stats.students ? Math.round(country.count / stats.students * 100) : 0 })),
      attention: attention.rows,
      pipeline: stageNames.map((status) => ({ status, count: stages.rows.find((stage) => stage.status === status)?.count || 0, enquiries: pipeline.rows.filter((enquiry) => enquiry.status === status) })),
    };
  }
}

@Controller('api/dashboard')
@UseGuards(AdminGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}
  @Get()
  summary() { return this.dashboard.summary(); }
}

@Module({ imports: [AuthModule], controllers: [DashboardController], providers: [DashboardService, AdminGuard] })
export class DashboardModule {}
