import { PartialType, OmitType } from '@nestjs/swagger';
import { CreatePeriodDto } from './create-period.dto';

export class UpdatePeriodDto extends PartialType(
  OmitType(CreatePeriodDto, ['semester', 'academicYear'] as const),
) {}
