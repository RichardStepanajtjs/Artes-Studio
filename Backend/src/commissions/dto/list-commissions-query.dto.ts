import { IsIn, IsOptional } from 'class-validator';
import {
  COMMISSION_STATUSES,
  type CommissionStatus,
} from '../schemas/commissions.schema.js';

export class ListCommissionsQueryDto {
  @IsOptional()
  @IsIn(COMMISSION_STATUSES)
  status?: CommissionStatus;
}
