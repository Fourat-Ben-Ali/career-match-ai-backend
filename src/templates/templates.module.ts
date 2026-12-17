import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { LatexTemplateEntity } from '../database/entities/latex-template.entity';
import { UserSettingsEntity } from '../database/entities/user-settings.entity';
import { TemplatesController } from './templates.controller';
import { TemplatesService } from './templates.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([LatexTemplateEntity, UserSettingsEntity]),
  ],
  controllers: [TemplatesController],
  providers: [TemplatesService],
})
export class TemplatesModule {}
