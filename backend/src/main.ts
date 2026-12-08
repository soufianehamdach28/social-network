import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { PerformanceInterceptor } from './common/interceptors/performance.interceptor';
import { getCorsOrigins } from './common/utils/cors.util';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Trust first reverse proxy (Nginx) so req.ip and req.protocol reflect the real client
  const expressApp = app.getHttpAdapter().getInstance();
  if (typeof expressApp?.set === 'function') {
    expressApp.set('trust proxy', 1);
  }

  // ── JWT_SECRET guard ──────────────────────────────────────────
  // Validated in AuthModule via the factory below; if it reaches here
  // without a secret the factory already threw, so no extra check needed.

  // ── CORS ──────────────────────────────────────────────────────
  const corsOrigin = getCorsOrigins();
  if (!process.env.CORS_ORIGIN) {
    logger.warn(
      'CORS_ORIGIN is not set. Defaulting to http://localhost:3000. ' +
      'Set CORS_ORIGIN in production.',
    );
  }
  app.enableCors({
    origin: corsOrigin,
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

