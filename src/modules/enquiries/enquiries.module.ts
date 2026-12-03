import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuthenticatedGuard } from '../auth/authenticated.guard';
import { OptionalAuthenticatedGuard } from '../auth/optional-authenticated.guard';
import { AdminGuard } from '../contacts/admin.guard';
import { EnquiriesController } from './enquiries.controller';
import { EnquiriesService } from './enquiries.service';
import { EmailModule } from '../email/email.module';

@Module({ imports: [AuthModule, EmailModule], controllers: [EnquiriesController], providers: [EnquiriesService, AdminGuard, AuthenticatedGuard, OptionalAuthenticatedGuard] })
export class EnquiriesModule {}
