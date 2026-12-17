import { CareerController } from './career.controller';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { ApplicationsModule } from './applications/applications.module';
import { CvModule } from './cv/cv.module';
import { OpportunitiesModule } from './opportunities/opportunities.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PreferencesModule } from './preferences/preferences.module';
import { ProfileModule } from './profile/profile.module';
import { TemplatesModule } from './templates/templates.module';

import { AccountModule } from './account/account.module';
import { NotificationsModule } from './notifications/notifications.module';
import { WorkspaceController } from './workspace.controller';
import { AiModule } from './ai/ai.module';
import { DiscoveryWorker } from './discovery.worker';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        migrationsRun: false,
        synchronize: false,
      }),
    }),
    AuthModule,
    AiModule,
    AccountModule,
    NotificationsModule,
    ApplicationsModule,
    OpportunitiesModule,
    CvModule,
    PreferencesModule,
    ProfileModule,
    TemplatesModule,
  ],
  controllers: [CareerController, AppController, WorkspaceController],
  providers: [AppService, DiscoveryWorker],
})
export class AppModule {}
