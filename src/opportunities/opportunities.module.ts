import { NotificationsModule } from '../notifications/notifications.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { JobOpportunityEntity } from '../database/entities/job-opportunity.entity';
import { JobPreferencesEntity } from '../database/entities/job-preferences.entity';
import { OpportunityBookmarkEntity } from '../database/entities/opportunity-bookmark.entity';
import { OpportunitiesController } from './opportunities.controller';
import { OpportunitiesService } from './opportunities.service';

@Module({
  imports: [
    NotificationsModule,
    AuthModule,
    TypeOrmModule.forFeature([
      JobOpportunityEntity,
      JobPreferencesEntity,
      OpportunityBookmarkEntity,
    ]),
  ],
  controllers: [OpportunitiesController],
  providers: [OpportunitiesService],
})
export class OpportunitiesModule {}
