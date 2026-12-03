import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseModule } from '../database/database.module';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';
import { AdminGuard } from '../contacts/admin.guard';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    DatabaseModule,
    EmailModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'shivam_abroad_super_secure_jwt_secret_key_2026'),
        signOptions: {
          expiresIn: '7d',
        },
      }),
    }),
  ],
  controllers: [StudentsController],
  providers: [StudentsService, AdminGuard],
  exports: [StudentsService],
})
export class StudentsModule {}
