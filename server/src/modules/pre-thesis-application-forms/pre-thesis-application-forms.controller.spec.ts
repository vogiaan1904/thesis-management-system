import { Test, TestingModule } from '@nestjs/testing';
import { PreThesisApplicationFormsController } from './pre-thesis-application-forms.controller';
import { PreThesisApplicationFormsService } from './pre-thesis-application-forms.service';

describe('PreThesisApplicationFormsController', () => {
  let controller: PreThesisApplicationFormsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PreThesisApplicationFormsController],
      providers: [PreThesisApplicationFormsService],
    }).compile();

    controller = module.get<PreThesisApplicationFormsController>(
      PreThesisApplicationFormsController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
