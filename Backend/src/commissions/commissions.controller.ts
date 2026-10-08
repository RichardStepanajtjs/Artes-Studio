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
  StreamableFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { AuthUser } from '../auth/auth-user.interface.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../auth/roles.guard.js';
import { CommissionsService } from './commissions.service.js';
import { CreateCommissionDto } from './dto/create-commission.dto.js';
import { ListCommissionsQueryDto } from './dto/list-commissions-query.dto.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import type { CommissionDocument } from './schemas/commissions.schema.js';
import {
  attachmentHeader,
  MAX_FILES_PER_UPLOAD,
  type UploadedReferenceFile,
} from './reference-files.js';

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

  // multipart/form-data with one or more "files" fields; limits in reference-files.ts
  @Post(':id/files')
  @UseInterceptors(FilesInterceptor('files', MAX_FILES_PER_UPLOAD))
  addFiles(
    @Param('id') id: string,
    @UploadedFiles() files: UploadedReferenceFile[],
    @CurrentUser() user: AuthUser,
  ): Promise<CommissionDocument> {
    return this.commissionsService.addFiles(id, user, files);
  }

  // Always served as a download, never rendered inline by the browser.
  @Get(':id/files/:fileId')
  async downloadFile(
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<StreamableFile> {
    const { file, stream } = await this.commissionsService.getFile(
      id,
      fileId,
      user,
    );
    return new StreamableFile(stream, {
      type: file.mimeType,
      length: file.size,
      disposition: attachmentHeader(file.originalName),
    });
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
