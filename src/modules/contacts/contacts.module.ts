import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ContactsController } from './contacts.controller';
import { ContactsService } from './contacts.service';
import { NewsletterController } from './newsletter.controller';
import { AdminGuard } from './admin.guard';

@Module({
  imports: [AuthModule],
  controllers: [ContactsController, NewsletterController],
  providers: [ContactsService, AdminGuard],
})
export class ContactsModule {}
