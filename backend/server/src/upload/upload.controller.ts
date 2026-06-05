import {
  Controller,
  Post,
  Patch,
  Body,
  Get,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Query,
  Res,
  ForbiddenException,
} from '@nestjs/common';
import * as express from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UploadService } from './upload.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Upload')
@Controller('upload')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UploadController {
  constructor(
    private readonly uploadService: UploadService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('document')
  async downloadDocument(
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') currentUserRole: string,
    @Query('url') encryptedUrl: string,
    @Res() res: express.Response,
  ) {
    if (!encryptedUrl) {
      throw new BadRequestException('URL parameter is required.');
    }

    const hasAccess = await this.uploadService.verifyDocumentAccess(
      encryptedUrl,
      currentUserId,
      currentUserRole,
    );

    if (!hasAccess) {
      throw new ForbiddenException('You do not have access to this document.');
    }

    const { decryptedBuffer, mimeType, fileName } =
      await this.uploadService.downloadAndDecryptDocument(encryptedUrl);

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.send(decryptedBuffer);
  }

  @Post('profile-photo')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadProfilePhoto(
    @CurrentUser('id') userId: string,
    @UploadedFile() file?: any,
  ) {
    if (!file) {
      throw new BadRequestException('Provide a valid file.');
    }
    const url = await this.uploadService.uploadProfilePhoto(userId, file);
    return { url };
  }

  @Post('application-document')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async uploadApplicationDocument(
    @CurrentUser('id') userId: string,
    @UploadedFile() file: any,
  ) {
    if (!file) {
      throw new BadRequestException('File not provided');
    }
    const url = await this.uploadService.uploadApplicationDocument(userId, file);
    return { url };
  }

  @Post('ad-image')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER, Role.WATCHMAN)
  async uploadAdImage(@UploadedFile() file: any) {
    if (!file) throw new BadRequestException('File not provided');
    const url = await this.uploadService.uploadAdImage(file);
    return { url };
  }

  @Post('common-room-image')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER, Role.WATCHMAN)
  async uploadCommonRoomImage(@UploadedFile() file: any) {
    if (!file) throw new BadRequestException('File not provided');
    const url = await this.uploadService.uploadCommonRoomImage(file);
    return { url };
  }

  @Post('dormitory-image')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async uploadDormitoryImage(@UploadedFile() file: any) {
    if (!file) throw new BadRequestException('File not provided');
    const url = await this.uploadService.uploadDormitoryImage(file);
    return { url };
  }

  @Get('me')
  async getMe(@CurrentUser('id') userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        patronymic: true,
        phone: true,
        address: true,
        bio: true,
        avatarUrl: true,
        role: true,
        resident: {
          include: {
            room: {
              include: {
                floor: {
                  include: {
                    dormitory: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  @Patch('profile')
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() data: { firstName?: string; lastName?: string; patronymic?: string; phone?: string; address?: string; bio?: string; studentId?: string; faculty?: string; year?: number },
  ) {
    return this.uploadService.updateProfile(userId, data);
  }
}
