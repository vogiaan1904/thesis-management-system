import {
  Injectable,
  CanActivate,
  ForbiddenException,
} from '@nestjs/common';
import { AppConfigService } from '../../shared/services/config.service';

@Injectable()
export class PasswordAuthGuard implements CanActivate {
  constructor(private readonly configService: AppConfigService) {}

  canActivate(): boolean {
    if (!this.configService.authConfig.passwordAuthEnabled) {
      throw new ForbiddenException(
        'Password authentication is disabled. Please sign in with Microsoft.',
      );
    }
    return true;
  }
}
