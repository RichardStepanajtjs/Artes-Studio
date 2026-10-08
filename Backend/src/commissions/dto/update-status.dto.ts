import { IsIn } from 'class-validator';
import {
  COMMISSION_STATUSES,
  type CommissionStatus,
} from '../schemas/commissions.schema.js';

export class UpdateStatusDto {
  @IsIn(COMMISSION_STATUSES)
  status: CommissionStatus;
}
