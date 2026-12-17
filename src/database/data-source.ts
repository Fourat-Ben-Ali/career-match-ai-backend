import { GeneralCv1740000000009 } from './migrations/1740000000009-GeneralCv';
import 'dotenv/config';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ApplicationStatusHistoryEntity } from './entities/application-status-history.entity';
import { CandidateProfileEntity } from './entities/candidate-profile.entity';
import { CvDocumentEntity } from './entities/cv-document.entity';
import { LatexTemplateEntity } from './entities/latex-template.entity';
import { JobOpportunityEntity } from './entities/job-opportunity.entity';
import { JobPreferencesEntity } from './entities/job-preferences.entity';
import { OpportunityBookmarkEntity } from './entities/opportunity-bookmark.entity';
import { PasswordResetTokenEntity } from './entities/password-reset-token.entity';
import { TrackedApplicationEntity } from './entities/tracked-application.entity';
import { UserSettingsEntity } from './entities/user-settings.entity';
import { UserEntity } from './entities/user.entity';
import { InitialAccountSchema1740000000000 } from './migrations/1740000000000-InitialAccountSchema';
import { ProfileAndPreferences1740000000001 } from './migrations/1740000000001-ProfileAndPreferences';
import { ApplicationTracker1740000000002 } from './migrations/1740000000002-ApplicationTracker';
import { Opportunities1740000000003 } from './migrations/1740000000003-Opportunities';
import { CvTemplatesSettings1740000000004 } from './migrations/1740000000004-CvTemplatesSettings';

import { NotificationEntity } from './entities/notification.entity';
import { Workspace1740000000005 } from './migrations/1740000000005-Workspace';
import { AiUsage1740000000006 } from './migrations/1740000000006-AiUsage';
import { CvExtraction1740000000007 } from './migrations/1740000000007-CvExtraction';
import { Integration1740000000008 } from './migrations/1740000000008-Integration';
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [
    NotificationEntity,
    CandidateProfileEntity,
    CvDocumentEntity,
    LatexTemplateEntity,
    JobOpportunityEntity,
    JobPreferencesEntity,
    OpportunityBookmarkEntity,
    PasswordResetTokenEntity,
    ApplicationStatusHistoryEntity,
    TrackedApplicationEntity,
    UserSettingsEntity,
    UserEntity,
  ],
  migrations: [
    InitialAccountSchema1740000000000,
    ProfileAndPreferences1740000000001,
    ApplicationTracker1740000000002,
    Opportunities1740000000003,
    CvTemplatesSettings1740000000004,
    Workspace1740000000005,
    AiUsage1740000000006,
    CvExtraction1740000000007,
    Integration1740000000008,
    GeneralCv1740000000009,
  ],
  synchronize: false,
});
