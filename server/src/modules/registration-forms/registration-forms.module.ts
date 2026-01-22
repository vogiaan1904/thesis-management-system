import { Module } from '@nestjs/common';
import { RegistrationFormsService } from './registration-forms.service';
import { RegistrationFormsController } from './registration-forms.controller';

@Module({
  controllers: [RegistrationFormsController],
  providers: [RegistrationFormsService],
})
export class RegistrationFormsModule {}
