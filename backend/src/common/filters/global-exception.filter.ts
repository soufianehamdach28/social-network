import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

const PRISMA_UNIQUE_VIOLATION = 'P2002';
const PRISMA_NOT_FOUND = 'P2025';
const PRISMA_INVALID_VALUE = 'P2023';
const PRISMA_FK_VIOLATION = 'P2003';
const PRISMA_CONNECTION_ERROR = 'P1001';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let errorDetails: string | null = null;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse: any = exception.getResponse();
      message = exceptionResponse?.message || exception.message;
      if (typeof exceptionResponse === 'object' && exceptionResponse?.error) {
        errorDetails = exceptionResponse.error;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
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
          this.logger.error('Database connection error', exception.message);
          break;
        default:
          status = HttpStatus.INTERNAL_SERVER_ERROR;
          message = 'An unexpected database error occurred.';
          this.logger.error(`Unhandled Prisma error [${exception.code}]`, exception.message);
      }
    } else if (exception instanceof Prisma.PrismaClientInitializationError) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = 'Database is temporarily unavailable. Please try again later.';
      this.logger.error('Prisma initialization error', exception.message);
    } else if (exception instanceof Error) {
      // Never leak raw internal Error messages/stack internals to clients
      this.logger.error('Unhandled exception', exception.stack);
      message = 'Internal server error';
    }

    const primaryMessage = Array.isArray(message) ? message[0] : message;

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message: primaryMessage,
      ...(Array.isArray(message) && message.length > 1 ? { errors: message } : {}),
      error: errorDetails,
    });
  }
}
