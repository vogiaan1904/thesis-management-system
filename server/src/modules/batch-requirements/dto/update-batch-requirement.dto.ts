import { PartialType } from '@nestjs/swagger';
import { CreateBatchRequirementDto } from './create-batch-requirement.dto';

export class UpdateBatchRequirementDto extends PartialType(
  CreateBatchRequirementDto,
) {}
