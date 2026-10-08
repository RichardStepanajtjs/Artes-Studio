import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsIn,
  IsArray,
  ValidateNested,
  IsDateString,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

class ReferenceFileDto {
  @IsString()
  @IsNotEmpty()
  fileName: string;

  @IsString()
  @IsNotEmpty()
  fileUrl: string;

  @IsNumber()
  @IsNotEmpty()
  fileSize: number;
}

export class CreateCommissionDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  studio?: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsOptional()
  vat?: string;

  @IsString()
  @IsOptional()
  @IsIn([
    'Engagement ring',
    'Wedding band',
    'Pendant',
    'Earrings',
    'Bracelet',
    'Custom / other',
  ])
  pieceType?: string;

  @IsString()
  @IsOptional()
  @IsIn([
    'Yellow gold',
    'White gold',
    'Rose gold',
    'Platinum',
    'Silver',
    'Not sure yet',
  ])
  metal?: string;

  @IsString()
  @IsOptional()
  size?: string;

  @IsString()
  @IsOptional()
  centerStone?: string;

  @IsString()
  @IsOptional()
  accentStones?: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ReferenceFileDto)
  referenceFiles?: ReferenceFileDto[];

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  @IsOptional()
  deadline?: string;
}
