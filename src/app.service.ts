import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): { status: string; message: string; timestamp: string } {
    return {
      status: 'success',
      message: 'Shivam Abroad Consultancy Backend API is running with NestJS + Fastify!',
      timestamp: new Date().toISOString(),
    };
  }

  getHealth(): { status: string; engine: string; uptime: number } {
    return {
      status: 'UP',
      engine: 'NestJS with Fastify Adapter',
      uptime: process.uptime(),
    };
  }
}
