import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  NotFoundException,
  BadRequestException,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  IsArray,
  IsOptional,
  IsBoolean,
  IsIn,
  ArrayUnique,
  IsString,
  MaxLength,
} from 'class-validator';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { CurrentUser } from './auth/current-user.decorator';
import type { AuthenticatedUser as User } from './auth/current-user.decorator';
import { NotificationsService } from './notifications/notifications.service';
const categories = [
  'tunisia',
  'greenhouse',
  'company-sites',
  'job-platforms',
  'public-listings',
];
class Sources {
  @IsOptional() @IsBoolean() scheduled?: boolean;
  @IsOptional() @IsString() @MaxLength(100) timezone?: string;
  @IsArray()
  @ArrayUnique()
  @IsIn(categories, { each: true })
  sources!: string[];
  @IsIn(['daily', 'weekly', 'never']) frequency!: string;
}
class Simulation {
  @IsString() @MaxLength(120) opportunityId!: string;
}
const simulations = `SELECT a.id,a.created_at AS "createdAt",a.opportunity_id AS "opportunityId",j.data->>'company' AS company,j.data->>'title' AS "jobTitle",'simulated' AS status FROM simulated_applications a JOIN job_opportunities j ON j.id=a.opportunity_id WHERE a.user_id=$1`;
@Controller()
@UseGuards(JwtAuthGuard)
export class WorkspaceController {
  constructor(
    private db: DataSource,
    private notifications: NotificationsService,
  ) {}
  @Get('applications/simulated') list(@CurrentUser() u: User) {
    return this.db.query(simulations + ' ORDER BY a.created_at DESC', [u.id]);
  }
  @Post('applications/simulated') async simulate(
    @CurrentUser() u: User,
    @Body() dto: Simulation,
  ) {
    const added = await this.db.query(
      'INSERT INTO simulated_applications(user_id,opportunity_id) SELECT $1,id FROM job_opportunities WHERE id=$2 AND is_sample=true ON CONFLICT DO NOTHING RETURNING id',
      [u.id, dto.opportunityId],
    );
    const [record] = await this.db.query(
      simulations + ' AND a.opportunity_id=$2',
      [u.id, dto.opportunityId],
    );
    if (!record) throw new NotFoundException();
    if (added.length)
      await this.notifications.createIfEnabled(
        u.id,
        'application',
        'Simulation saved',
        'No application was sent.',
      );
    return record;
  }
  @Get('discovery/sources') async sources(@CurrentUser() u: User) {
    const config = (
      await this.db.query(
        'SELECT sources,frequency,timezone,scheduled FROM discovery_sources WHERE user_id=$1',
        [u.id],
      )
    )[0] ?? {
      sources: ['greenhouse'],
      frequency: 'weekly',
      timezone: 'UTC',
      scheduled: false,
    };
    // Legacy multi-source selections predate the live connector.
    if (
      config.sources.includes('public-listings') ||
      config.sources.includes('job-platforms')
    )
      return { ...config, sources: ['greenhouse'] };
    return config;
  }
  @Put('discovery/sources') async configure(
    @CurrentUser() u: User,
    @Body() dto: Sources,
  ) {
    const timezone = dto.timezone ?? 'UTC';
    if (
      !(
        await this.db.query(
          'SELECT name FROM pg_timezone_names WHERE name=$1',
          [timezone],
        )
      ).length
    )
      throw new BadRequestException('Unknown time zone');
    await this.db.query(
      'INSERT INTO discovery_sources(user_id,sources,frequency,timezone,scheduled) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id) DO UPDATE SET sources=$2,frequency=$3,timezone=$4,scheduled=$5',
      [u.id, dto.sources, dto.frequency, timezone, !!dto.scheduled],
    );
    return dto;
  }
  @Post('discovery/runs') async start(@CurrentUser() u: User) {
    const config = await this.sources(u);
    const [preference] = await this.db.query(
      'SELECT data FROM job_preferences WHERE user_id=$1',
      [u.id],
    );
    if (
      !preference?.data.discovery.enabled ||
      !preference.data.jobTitles.length ||
      !config.sources.length
    )
      throw new BadRequestException(
        'Enable discovery and save a job title in Preferences first.',
      );
    return (
      await this.db.query(
        "INSERT INTO discovery_runs(user_id,sources,status,live) VALUES($1,$2,'queued',$3) RETURNING id,status,live",
        [
          u.id,
          config.sources,
          config.sources.includes('greenhouse') ||
            config.sources.includes('tunisia'),
        ],
      )
    )[0];
  }
  @Get('discovery/runs') history(@CurrentUser() u: User) {
    return this.db.query(
      'SELECT * FROM discovery_runs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 10',
      [u.id],
    );
  }
  @Post('discovery/runs/:id/cancel') async cancel(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.db.query(
      "UPDATE discovery_runs SET status='cancelled',finished_at=now() WHERE id=$1 AND user_id=$2 AND status IN ('queued','running')",
      [id, u.id],
    );
    return this.run(u, id);
  }
  @Get('discovery/runs/:id') async run(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const [record] = await this.db.query(
      'SELECT * FROM discovery_runs WHERE user_id=$1 AND id=$2',
      [u.id, id],
    );
    if (!record) throw new NotFoundException();
    return record;
  }
  @Get('dashboard/summary') async summary(@CurrentUser() u: User) {
    return (
      await this.db.query(
        `SELECT (SELECT count(*)::int FROM tracked_applications WHERE user_id=$1) AS applications,(SELECT count(*)::int FROM simulated_applications WHERE user_id=$1) AS simulations,(SELECT count(*)::int FROM opportunity_bookmarks WHERE user_id=$1) AS bookmarks,(SELECT count(*)::int FROM cv_documents WHERE user_id=$1) AS cvs,(SELECT count(*)::int FROM notifications WHERE user_id=$1 AND read_at IS NULL) AS unread`,
        [u.id],
      )
    )[0];
  }
  @Get('dashboard/activity') activity(
    @CurrentUser() u: User,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    if (limit < 1 || limit > 50) throw new BadRequestException();
    return this.db.query(
      `SELECT 'Application · '||job_title AS title,updated_at AS "createdAt" FROM tracked_applications WHERE user_id=$1 UNION ALL SELECT 'CV · '||file_name,created_at FROM cv_documents WHERE user_id=$1 UNION ALL SELECT 'Simulation · '||opportunity_id,created_at FROM simulated_applications WHERE user_id=$1 UNION ALL SELECT 'Discovery · '||status,created_at FROM discovery_runs WHERE user_id=$1 ORDER BY "createdAt" DESC LIMIT $2`,
      [u.id, limit],
    );
  }
}
