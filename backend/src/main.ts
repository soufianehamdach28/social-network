import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { PerformanceInterceptor } from './common/interceptors/performance.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // ── JWT_SECRET guard ──────────────────────────────────────────
  // Validated in AuthModule via the factory below; if it reaches here
  // without a secret the factory already threw, so no extra check needed.

  // ── CORS ──────────────────────────────────────────────────────
  const corsOrigin = process.env.CORS_ORIGIN;
  if (!corsOrigin) {
    logger.warn(
      'CORS_ORIGIN is not set. Defaulting to http://localhost:3000. ' +
      'Set CORS_ORIGIN in production.',
    );
  }
  app.enableCors({
    origin: corsOrigin || 'http://localhost:3000',
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor(), new PerformanceInterceptor());

  await app.listen(process.env.PORT ?? 8000);
}
bootstrap();

