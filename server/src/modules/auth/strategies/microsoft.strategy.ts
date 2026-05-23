import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import {
  OIDCStrategy,
  IOIDCStrategyOptionWithRequest,
  IProfile,
} from 'passport-azure-ad';
import { AppConfigService } from '../../../shared/services/config.service';
import { AuthService } from '../auth.service';

@Injectable()
export class MicrosoftStrategy extends PassportStrategy(
  OIDCStrategy,
  'microsoft',
) {
  constructor(
    private readonly appConfigService: AppConfigService,
    private readonly authService: AuthService,
  ) {
    const config = appConfigService.microsoftOAuthConfig;

    const options: IOIDCStrategyOptionWithRequest = {
      identityMetadata: `https://login.microsoftonline.com/${config.tenantId}/v2.0/.well-known/openid-configuration`,
      clientID: config.clientId,
      clientSecret: config.clientSecret,
      responseType: 'code',
      responseMode: 'query',
      redirectUrl: config.redirectUri,
      allowHttpForRedirectUrl: true, // Allow http for localhost development
      scope: ['openid', 'profile', 'email'],
      passReqToCallback: false,
      loggingLevel: 'error',
      loggingNoPII: false,
    };

    super(options);
  }

  // Domain validation and role resolution live in AuthService.findOrCreateOAuthUser;
  // this strategy only extracts the profile and delegates.
  async validate(profile: IProfile): Promise<any> {
    const email =
      profile._json?.email || profile._json?.preferred_username || profile.upn;
    const microsoftId = profile.oid;
    const fullName = profile.displayName || profile._json?.name || 'Unknown';

    if (!email) {
      throw new UnauthorizedException('No email found in Microsoft profile');
    }

    return this.authService.findOrCreateOAuthUser({
      email,
      microsoftId,
      fullName,
    });
  }
}
