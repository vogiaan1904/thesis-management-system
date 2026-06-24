import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { PreThesisApplicationsGateway } from './pre-thesis-applications.gateway';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';

describe('PreThesisApplicationsGateway', () => {
  let gateway: PreThesisApplicationsGateway;
  let jwtService: JwtService;

  const mockClient = {
    handshake: { auth: {}, query: {} },
    data: {} as Record<string, unknown>,
    disconnect: jest.fn(),
    join: jest.fn(),
    emit: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PreThesisApplicationsGateway,
        { provide: PrismaService, useValue: createMockPrismaService() },
        {
          provide: JwtService,
          useValue: { verify: jest.fn() },
        },
      ],
    }).compile();

    gateway = module.get(PreThesisApplicationsGateway);
    jwtService = module.get(JwtService);
  });

  describe('handleConnection', () => {
    it('should disconnect when no token provided', async () => {
      mockClient.disconnect.mockClear();
      await gateway.handleConnection(mockClient as any);
      expect(mockClient.disconnect).toHaveBeenCalled();
    });

    it('should disconnect when token is invalid', async () => {
      mockClient.disconnect.mockClear();
      mockClient.handshake.auth = { token: 'bad-token' };
      (jwtService.verify as jest.Mock).mockImplementation(() => {
        throw new Error('invalid token');
      });
      await gateway.handleConnection(mockClient as any);
      expect(mockClient.disconnect).toHaveBeenCalled();
    });

    it('should join user room when token is valid', async () => {
      mockClient.disconnect.mockClear();
      mockClient.join.mockClear();
      mockClient.handshake.auth = { token: 'valid-token' };
      (jwtService.verify as jest.Mock).mockReturnValue({ sub: 'user-uuid-1' });
      await gateway.handleConnection(mockClient as any);
      expect(mockClient.disconnect).not.toHaveBeenCalled();
      expect(mockClient.join).toHaveBeenCalledWith('user-user-uuid-1');
    });
  });
});
