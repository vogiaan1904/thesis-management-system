import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Res,
  Query,
  ForbiddenException,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PasswordAuthGuard } from '../../common/guards/password-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AppConfigService } from '../../shared/services/config.service';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle, SkipThrottle } from '@nestjs/throttler';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private configService: AppConfigService,
  ) {}

  // Gated by PasswordAuthGuard: returns 403 when PASSWORD_AUTH_ENABLED=false (prod default).
  @Throttle({ short: { limit: 5, ttl: 60000 } })
  @Public()
  @UseGuards(PasswordAuthGuard, AuthGuard('local'))
  @Post('login')
  @ApiOperation({ summary: 'User login (disabled in production)' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({
    status: 403,
    description: 'Password auth disabled — use Microsoft OAuth',
  })
  async login(@Body() _loginDto: LoginDto, @Request() req) {
    return this.authService.login(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Profile retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getProfile(@CurrentUser('id') userId: string) {
    return this.authService.getProfile(userId);
  }

  // ============ OAuth Endpoints ============

  @SkipThrottle()
  @Public()
  @Get('oauth/status')
  @ApiOperation({
    summary: 'Get enabled auth methods (password + Microsoft OAuth)',
  })
  async getOAuthStatus() {
    const ms = this.configService.microsoftOAuthConfig;
    const auth = this.configService.authConfig;
    return {
      passwordAuthEnabled: auth.passwordAuthEnabled,
      microsoft: {
        enabled: ms.enabled,
        studentDomain: ms.studentDomain,
        instructorDomain: ms.instructorDomain,
      },
    };
  }

  @SkipThrottle()
  @Public()
  @Get('microsoft')
  @UseGuards(AuthGuard('microsoft'))
  @ApiOperation({ summary: 'Initiate Microsoft OAuth login' })
  async microsoftLogin() {
    // Guard will redirect to Microsoft
  }

  @Public()
  @Get('microsoft/callback')
  @UseGuards(AuthGuard('microsoft'))
  @ApiOperation({ summary: 'Microsoft OAuth callback' })
  async microsoftCallback(@Request() req, @Res() res: Response) {
    try {
      const loginResult = await this.authService.login(req.user);
      const frontendUrl =
        this.configService.microsoftOAuthConfig.frontendCallbackUrl;

      const params = new URLSearchParams({
        token: loginResult.access_token,
        user: JSON.stringify(loginResult.user),
      });

      res.redirect(`${frontendUrl}?${params.toString()}`);
    } catch (error) {
      const frontendUrl =
        this.configService.microsoftOAuthConfig.frontendCallbackUrl;
      res.redirect(`${frontendUrl}?error=${encodeURIComponent(error.message)}`);
    }
  }

  @Public()
  @Get('mock-oauth')
  @ApiOperation({ summary: 'Mock OAuth for development testing' })
  async mockOAuth(@Query('email') email: string, @Res() res: Response) {
    if (this.configService.isProd) {
      throw new ForbiddenException('Not available in production');
    }

    const testEmail = email || 'ITITIU20001@student.hcmiu.edu.vn';
    const { frontendCallbackUrl, studentDomain } =
      this.configService.microsoftOAuthConfig;
    const isStudent = testEmail.endsWith(`@${studentDomain}`);

    try {
      const mockUser = await this.authService.findOrCreateOAuthUser({
        email: testEmail,
        microsoftId: `mock-${Date.now()}`,
        fullName: isStudent ? 'Test Student' : 'Test Instructor',
      });

      const loginResult = await this.authService.login(mockUser);
      const params = new URLSearchParams({
        token: loginResult.access_token,
        user: JSON.stringify(loginResult.user),
      });

      res.redirect(`${frontendCallbackUrl}?${params.toString()}`);
    } catch (error) {
      res.redirect(
        `${frontendCallbackUrl}?error=${encodeURIComponent(error.message)}`,
      );
    }
  }
}
