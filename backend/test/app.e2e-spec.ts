import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';

describe('AppController & Security Boundaries (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET / returns health message wrapped in TransformInterceptor', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    expect(res.body.data).toBe('Backend is running');
  });

  it('Removed unguarded legacy routes return 404', async () => {
    await request(app.getHttpServer()).get('/sessions').expect(404);
    await request(app.getHttpServer()).get('/messages').expect(404);
    await request(app.getHttpServer()).get('/group-members').expect(404);
    await request(app.getHttpServer()).get('/saved-posts').expect(404);
  });

  it('Guarded feature routes reject unauthenticated requests with 401', async () => {
    await request(app.getHttpServer()).get('/feed').expect(401);
    await request(app.getHttpServer()).get('/conversations').expect(401);
    await request(app.getHttpServer()).get('/notifications').expect(401);
    await request(app.getHttpServer()).get('/users/me').expect(401);
  });
});
