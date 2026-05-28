import { Injectable, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import ImageKit from 'imagekit';
import { PrismaService } from '../prisma/prisma.service';

// Use a type alias to fix Multer type issues if global Express.Multer.File is not available
type MulterFile = any; // Fallback for compilation

@Injectable()
export class UploadService {
  private imagekit: ImageKit;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
    this.imagekit = new ImageKit({
      publicKey: this.configService.get<string>('IMAGEKIT_PUBLIC_KEY') || '',
      privateKey: this.configService.get<string>('IMAGEKIT_PRIVATE_KEY') || '',
      urlEndpoint: this.configService.get<string>('IMAGEKIT_URL_ENDPOINT') || '',
    });
  }

  async uploadProfilePhoto(userId: string, file: any): Promise<string> {
    try {
      const response = await this.imagekit.upload({
        file: file.buffer, 
        fileName: `profile_${userId}_${Date.now()}.${file.mimetype.split('/')[1] || 'jpg'}`,
        folder: '/profile-photos/',
      });

      // Update Prisma user
      await this.prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: response.url },
      });

      return response.url;
    } catch (error) {
      console.error('ImageKit upload error', error);
      throw new InternalServerErrorException('Failed to upload image');
    }
  }

  async uploadApplicationDocument(userId: string, file: any): Promise<string> {
    try {
      const originalExt = file.originalname.split('.').pop() || 'jpg';
      const response = await this.imagekit.upload({
        file: file.buffer,
        fileName: `${file.originalname.split('.')[0]}_${Date.now()}.${originalExt}`,
        folder: `/requests/${userId}/`,
      });
      return response.url;
    } catch (error) {
      console.error('ImageKit Upload Error:', error);
      throw new BadRequestException('Failed to upload document');
    }
  }

  async uploadAdImage(file: any): Promise<string> {
    try {
      const response = await this.imagekit.upload({
        file: file.buffer,
        fileName: `ad_${Date.now()}.${file.mimetype.split('/')[1] || 'jpg'}`,
        folder: '/ads/',
      });
      return response.url;
    } catch (error) {
      console.error('ImageKit Upload Error:', error);
      throw new BadRequestException('Failed to upload ad image');
    }
  }

  async uploadCommonRoomImage(file: any): Promise<string> {
    try {
      const response = await this.imagekit.upload({
        file: file.buffer,
        fileName: `common_room_${Date.now()}.${file.mimetype.split('/')[1] || 'jpg'}`,
        folder: '/common_room/',
      });
      return response.url;
    } catch (error) {
      console.error('ImageKit Upload Error:', error);
      throw new BadRequestException('Failed to upload common room image');
    }
  }

  async uploadDormitoryImage(file: any): Promise<string> {
    try {
      const response = await this.imagekit.upload({
        file: file.buffer,
        fileName: `dormitory_${Date.now()}.${file.mimetype.split('/')[1] || 'jpg'}`,
        folder: '/dormitory/',
      });
      return response.url;
    } catch (error) {
      console.error('ImageKit Upload Error:', error);
      throw new BadRequestException('Failed to upload dormitory image');
    }
  }

  async updateProfile(userId: string, data: { firstName?: string; lastName?: string; patronymic?: string; phone?: string; address?: string; bio?: string }) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...data,
        name: `${data.firstName || ''} ${data.patronymic || ''} ${data.lastName || ''}`.replace(/\s+/g, ' ').trim(),
      },
    });
  }
}
