import {
  IsDateString,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { METALS, PIECE_TYPES } from '../schemas/commissions.schema.js';

// owner and status are set by the server; referenceFiles by the upload endpoint.
export class CreateCommissionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  studio?: string;

  @IsEmail()
  @IsNotEmpty()
  @MaxLength(254)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  phone: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  vat?: string;

  @IsString()
  @IsOptional()
  @IsIn(PIECE_TYPES)
  pieceType?: string;

  @IsString()
  @IsOptional()
  @IsIn(METALS)
  metal?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  size?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  centerStone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  accentStones?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description: string;

  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @IsDateString()
  @IsOptional()
  deadline?: string;
}
