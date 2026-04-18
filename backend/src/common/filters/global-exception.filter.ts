import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errorDetails = null;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse: any = exception.getResponse();
      
      message = exceptionResponse.message || exception.message;
      if (typeof exceptionResponse === 'object' && exceptionResponse.error) {
        errorDetails = exceptionResponse.error;
      }
    } else if (exception instanceof Error) {
      // General application errors and Prisma errors usually fall here
      message = exception.message;
      if (exception.name.includes('Prisma')) {
        status = HttpStatus.BAD_REQUEST; // Mapping Prisma errors generally to Bad Request
        message = 'Database operation failed';
      }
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
