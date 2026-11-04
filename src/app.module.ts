import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './modules/database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { StudentsModule } from './modules/students/students.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { EnquiriesModule } from './modules/enquiries/enquiries.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { LoanEnquiriesModule } from './modules/loan-enquiries/loan-enquiries.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    AuthModule,
    StudentsModule,
    ContactsModule,
    EnquiriesModule,
    DashboardModule,
    LoanEnquiriesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
