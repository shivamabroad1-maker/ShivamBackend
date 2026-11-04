import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true }),
  );

  // Global validation pipe for DTO validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: errors.flatMap((error) => Object.values(error.constraints || {})),
        fieldErrors: Object.fromEntries(errors.map((error) => [error.property, Object.values(error.constraints || {})[0] || 'Invalid value'])),
      }),
    }),
  );

  // Enable CORS for frontend client
  await app.register(require('@fastify/cors'), {
    origin: [
  'http://localhost:5173',
  ...(process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((url) => url.trim())
    : []),
],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  const port = Number(process.env.PORT || 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 NestJS Fastify Server is running on: http://localhost:${port}/api`);
}

bootstrap();
