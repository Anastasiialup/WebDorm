import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { UploadService } from './upload.service';

@Injectable()
export class ImageKitInterceptor implements NestInterceptor {
  constructor(private readonly uploadService: UploadService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    
    // Determine the external backend base URL dynamically from the request headers
    const host = request.get('host') || 'localhost:3000';
    
    // Handle proxy protocol headers if available (like x-forwarded-proto in cloud hosting)
    const protocol = request.headers['x-forwarded-proto'] || request.protocol || 'http';
    const backendBaseUrl = `${protocol}://${host}`;

    // Extract authorization token from headers or query
    const authHeader = request.headers.authorization;
    let token = '';
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (request.query && request.query.token) {
      token = request.query.token as string;
    }

    return next.handle().pipe(
      map((data) => this.processData(data, backendBaseUrl, token)),
    );
  }

  private processData(data: any, backendBaseUrl: string, token: string): any {
    if (data === null || data === undefined) return data;

    if (typeof data === 'string') {
      return this.uploadService.processMediaUrl(data, backendBaseUrl, token);
    }

    if (data instanceof Date) {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map((item) => this.processData(item, backendBaseUrl, token));
    }

    if (typeof data === 'object') {
      if (Buffer.isBuffer(data)) return data;
      
      const result = {};
      for (const key of Object.keys(data)) {
        result[key] = this.processData(data[key], backendBaseUrl, token);
      }
      return result;
    }

    return data;
  }
}
