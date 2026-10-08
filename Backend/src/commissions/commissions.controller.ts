import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.interface.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../auth/roles.guard.js';
import { CommissionsService } from './commissions.service.js';
import { CreateCommissionDto } from './dto/create-commission.dto.js';
import { ListCommissionsQueryDto } from './dto/list-commissions-query.dto.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import type { CommissionDocument } from './schemas/commissions.schema.js';

@Controller('commissions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CommissionsController {
  constructor(private readonly commissionsService: CommissionsService) {}

  @Post()
  create(
    @Body() dto: CreateCommissionDto,
    @CurrentUser() user: AuthUser,
  ): Promise<CommissionDocument> {
    return this.commissionsService.create(dto, user);
  }

  @Get()
  findAll(
    @Query() query: ListCommissionsQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<CommissionDocument[]> {
    return this.commissionsService.findAll(user, query.status);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<CommissionDocument> {
    return this.commissionsService.findOne(id, user);
  }

  @Roles('admin')
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateStatusDto,
  ): Promise<CommissionDocument> {
    return this.commissionsService.updateStatus(id, dto.status);
  }

  @Roles('admin')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string): Promise<void> {
    return this.commissionsService.remove(id);
  }
}
