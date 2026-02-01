import { Module } from '@nestjs/common';
import { PreThesisApplicationFormsService } from './pre-thesis-application-forms.service';
import { PreThesisApplicationFormsController } from './pre-thesis-application-forms.controller';

@Module({
  controllers: [PreThesisApplicationFormsController],
  providers: [PreThesisApplicationFormsService],
})
export class PreThesisApplicationFormsModule {}
