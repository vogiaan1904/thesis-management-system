import { Test, TestingModule } from '@nestjs/testing';
import { PreThesisApplicationFormsService } from './pre-thesis-application-forms.service';

describe('PreThesisApplicationFormsService', () => {
  let service: PreThesisApplicationFormsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PreThesisApplicationFormsService],
    }).compile();

    service = module.get<PreThesisApplicationFormsService>(
      PreThesisApplicationFormsService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
