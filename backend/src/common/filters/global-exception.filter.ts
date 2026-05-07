import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';

/** Prisma error codes we handle explicitly. */
const PRISMA_UNIQUE_VIOLATION = 'P2002';     // Unique constraint failed
const PRISMA_NOT_FOUND        = 'P2025';     // Record not found
const PRISMA_INVALID_VALUE    = 'P2023';     // Malformed UUID / invalid value
const PRISMA_FK_VIOLATION     = 'P2003';     // Foreign key constraint failed
const PRISMA_CONNECTION_ERROR = 'P1001';     // Cannot reach database server

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errorDetails: string | null = null;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse: any = exception.getResponse();
      message = exceptionResponse.message || exception.message;
      if (typeof exceptionResponse === 'object' && exceptionResponse.error) {
        errorDetails = exceptionResponse.error;
      }
    } else if (isPrismaError(exception)) {
      // Map each Prisma error code to the semantically correct HTTP status.
      const code: string = (exception as any).code;
      switch (code) {
        case PRISMA_UNIQUE_VIOLATION:
          status = HttpStatus.CONFLICT;
          message = 'A record with this value already exists.';
          break;
        case PRISMA_NOT_FOUND:
          status = HttpStatus.NOT_FOUND;
          message = 'The requested record was not found.';
          break;
        case PRISMA_INVALID_VALUE:
          status = HttpStatus.BAD_REQUEST;
          message = 'Invalid value provided for a field (e.g. malformed UUID).';
          break;
        case PRISMA_FK_VIOLATION:
          status = HttpStatus.BAD_REQUEST;
          message = 'Related record does not exist.';
          break;
        case PRISMA_CONNECTION_ERROR:
          status = HttpStatus.SERVICE_UNAVAILABLE;
          message = 'Database is temporarily unavailable. Please try again later.';
          this.logger.error('Database connection error', (exception as Error).message);
          break;
        default:
          status = HttpStatus.INTERNAL_SERVER_ERROR;
          message = 'An unexpected database error occurred.';
          this.logger.error(`Unhandled Prisma error [${code}]`, (exception as Error).message);
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      this.logger.error('Unhandled exception', exception.stack);
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message: Array.isArray(message) ? message[0] : message,
      error: errorDetails,
    });
  }
}

/** Type guard: detects Prisma client errors by duck-typing on the `code` property. */
function isPrismaError(exception: unknown): boolean {
  return (
    exception instanceof Error &&
    (exception.constructor.name === 'PrismaClientKnownRequestError' ||
     exception.constructor.name === 'PrismaClientInitializationError' ||
     'code' in exception)
  );
}

