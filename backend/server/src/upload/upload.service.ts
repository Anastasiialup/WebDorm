import { Injectable, InternalServerErrorException } from '@nestjs/common';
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
        file: file.buffer.toString('base64'), // required for multer buffer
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
}
