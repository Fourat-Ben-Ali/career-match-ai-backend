import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { JobPreferencesEntity } from '../database/entities/job-preferences.entity';
import { PreferencesController } from './preferences.controller';
import { PreferencesService } from './preferences.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([JobPreferencesEntity])],
  controllers: [PreferencesController],
  providers: [PreferencesService],
})
export class PreferencesModule {}
