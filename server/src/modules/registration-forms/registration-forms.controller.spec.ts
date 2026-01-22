import { Test, TestingModule } from '@nestjs/testing';
import { RegistrationFormsController } from './registration-forms.controller';
import { RegistrationFormsService } from './registration-forms.service';

describe('RegistrationFormsController', () => {
  let controller: RegistrationFormsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RegistrationFormsController],
      providers: [RegistrationFormsService],
    }).compile();

    controller = module.get<RegistrationFormsController>(RegistrationFormsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
