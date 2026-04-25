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
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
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

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private configService: AppConfigService,
  ) {}

  @Public()
  @UseGuards(AuthGuard('local'))
  @Post('login')
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials',
  })
  async login(@Body() loginDto: LoginDto, @Request() req) {
    return this.authService.login(req.user);
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'User registration' })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully',
  })
  @ApiResponse({
    status: 409,
    description: 'User ID or email already exists',
  })
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({
    status: 200,
    description: 'Profile retrieved successfully',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async getProfile(@CurrentUser('id') userId: string) {
    return this.authService.getProfile(userId);
  }

  // ============ OAuth Endpoints ============

  @Public()
  @Get('oauth/status')
  @ApiOperation({ summary: 'Get OAuth providers status' })
  async getOAuthStatus() {
    const config = this.configService.microsoftOAuthConfig;
    return {
      microsoft: {
        enabled: config.enabled,
        studentDomain: config.studentDomain,
        instructorDomain: config.instructorDomain,
      },
    };
  }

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

      // Redirect to frontend with token in URL params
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
    // Only available in development
    if (this.configService.isProd) {
      throw new ForbiddenException('Not available in production');
    }

    const testEmail = email || 'ITITIU20001@student.hcmiu.edu.vn';
    const { studentDomain, instructorDomain, frontendCallbackUrl } =
      this.configService.microsoftOAuthConfig;

    const isStudent = testEmail.endsWith(`@${studentDomain}`);
    const isInstructor = testEmail.endsWith(`@${instructorDomain}`);

    // Validate domain
    if (!isStudent && !isInstructor) {
      res.redirect(
        `${frontendCallbackUrl}?error=${encodeURIComponent(`Only @${studentDomain} or @${instructorDomain} emails are allowed`)}`,
      );
      return;
    }

    const role = isInstructor ? 'INSTRUCTOR' : 'STUDENT';
    const mockFullName = isInstructor ? 'Test Instructor' : 'Test Student';

    // Simulate OAuth flow with mock user
    const mockUser = await this.authService.findOrCreateOAuthUser({
      email: testEmail,
      microsoftId: `mock-${Date.now()}`,
      fullName: mockFullName,
      role,
    });

    const loginResult = await this.authService.login(mockUser);
    const frontendUrl = frontendCallbackUrl;

    const params = new URLSearchParams({
      token: loginResult.access_token,
      user: JSON.stringify(loginResult.user),
    });

    res.redirect(`${frontendUrl}?${params.toString()}`);
  }
}
