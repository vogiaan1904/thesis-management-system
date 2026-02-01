import { Module } from '@nestjs/common';
import { ThesisTopicRegistrationFormsService } from './thesis-registration-forms.service';
import { ThesisRegistrationFormsController } from './thesis-registration-forms.controller';

@Module({
  controllers: [ThesisRegistrationFormsController],
  providers: [ThesisTopicRegistrationFormsService],
  exports: [ThesisTopicRegistrationFormsService],
})
export class ThesisRegistrationFormsModule {}
