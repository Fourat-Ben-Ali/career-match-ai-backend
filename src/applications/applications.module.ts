import { NotificationsModule } from '../notifications/notifications.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ApplicationStatusHistoryEntity } from '../database/entities/application-status-history.entity';
import { TrackedApplicationEntity } from '../database/entities/tracked-application.entity';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  imports: [
    NotificationsModule,
    AuthModule,
    TypeOrmModule.forFeature([
      ApplicationStatusHistoryEntity,
      TrackedApplicationEntity,
    ]),
  ],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
