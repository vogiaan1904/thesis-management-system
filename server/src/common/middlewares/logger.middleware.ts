import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { LoggerService } from '@services/logger.service';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: LoggerService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const requestId = (req.headers['x-request-id'] as string) || randomUUID();
    const start = process.hrtime();

    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-Id', requestId);

    res.on('finish', () => {
      const diff = process.hrtime(start);
      const responseTimeMs = +(diff[0] * 1e3 + diff[1] * 1e-6).toFixed(2);
      const responseSize = parseInt(res.get('content-length') || '0', 10) || 0;

      const user = (
        req as Request & { user?: { userId?: string; role?: string } }
      ).user;

      const msg = `${req.method} ${req.originalUrl} ${res.statusCode} - ${responseTimeMs}ms - ${responseSize}B`;

      this.logger.httpLog(msg, {
        requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        responseTimeMs,
        responseSize,
        ip: this.getClientIp(req),
        userAgent: req.get('user-agent') || '-',
        userId: user?.userId || null,
        userRole: user?.role || null,
        referer: req.get('referer') || null,
        origin: req.get('origin') || null,
        contentType: req.get('content-type') || null,
        requestSize: parseInt(req.get('content-length') || '0', 10) || 0,
      });
    });

    next();
  }

  private getClientIp(req: Request): string {
    const xff = req.headers['x-forwarded-for'];
    if (xff) {
      const first = typeof xff === 'string' ? xff : xff[0];
      return first.split(',')[0].trim();
    }
    return (
      (req.headers['x-real-ip'] as string) ||
      req.ip ||
      req.socket.remoteAddress ||
      '-'
    );
  }
}
