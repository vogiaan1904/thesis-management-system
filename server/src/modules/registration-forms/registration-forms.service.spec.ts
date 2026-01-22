import { Test, TestingModule } from '@nestjs/testing';
import { RegistrationFormsService } from './registration-forms.service';

describe('RegistrationFormsService', () => {
  let service: RegistrationFormsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RegistrationFormsService],
    }).compile();

    service = module.get<RegistrationFormsService>(RegistrationFormsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
