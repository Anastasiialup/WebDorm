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

  private getEncryptionKey(): Buffer {
    const rawKey = this.configService.get<string>('DOCUMENT_ENCRYPTION_KEY');
    if (rawKey && rawKey.length === 64) {
      return Buffer.from(rawKey, 'hex');
    }
    const jwtSecret = this.configService.get<string>('JWT_SECRET') || 'webdorm-fallback-key-secret-value-longer-needed';
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(jwtSecret).digest();
  }

  private encryptBuffer(buffer: Buffer): { encrypted: Buffer; iv: string; tag: string } {
    const crypto = require('crypto');
    const iv = crypto.randomBytes(12);
    const key = this.getEncryptionKey();
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    
    const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
    const tag = cipher.getAuthTag();

    return {
      encrypted,
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
    };
  }

  private decryptBuffer(buffer: Buffer, ivHex: string, tagHex: string): Buffer {
    const crypto = require('crypto');
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const key = this.getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(buffer), decipher.final()]);
  }

  async verifyDocumentAccess(url: string, currentUserId: string, currentUserRole: string): Promise<boolean> {
    if (currentUserRole === 'ADMIN') {
      return true;
    }

    const requestsPattern = /\/requests\/([^/]+)\//;
    const match = url.match(requestsPattern);
    if (!match || !match[1]) {
      return false;
    }
    const ownerId = match[1];

    if (ownerId === currentUserId) {
      return true;
    }

    if (['WATCHMAN', 'MASTER', 'ACCOUNTANT'].includes(currentUserRole)) {
      const resident = await this.prisma.resident.findUnique({
        where: { userId: ownerId },
        include: { room: { include: { floor: true } } },
      });

      let studentDormId: string | null = null;
      if (resident?.room?.floor?.dormitoryId) {
        studentDormId = resident.room.floor.dormitoryId;
      } else {
        const application = await this.prisma.application.findFirst({
          where: { userId: ownerId },
          include: { room: { include: { floor: true } } },
        });
        studentDormId = application?.room?.floor?.dormitoryId || null;
      }

      if (studentDormId) {
        const staffUser = await this.prisma.user.findUnique({
          where: { id: currentUserId },
          include: { managedDormitories: true },
        });
        const managedDormIds = staffUser?.managedDormitories.map((d) => d.id) || [];
        return managedDormIds.includes(studentDormId);
      }
    }

    return false;
  }

  async downloadAndDecryptDocument(urlStr: string): Promise<{ decryptedBuffer: Buffer; mimeType: string; fileName: string }> {
    try {
      const url = new URL(urlStr);
      const iv = url.searchParams.get('iv');
      const tag = url.searchParams.get('tag');

      if (!iv || !tag) {
        throw new BadRequestException('Invalid document URL format (missing decryption parameters).');
      }

      const cleanUrl = urlStr.split('?')[0];
      const signedUrl = this.imagekit.url({
        src: cleanUrl,
        signed: true,
        expireSeconds: 60,
      });

      const response = await fetch(signedUrl);
      if (!response.ok) {
        throw new Error(`Failed to download file from ImageKit: status ${response.status}`);
      }

      const encryptedBuffer = Buffer.from(await response.arrayBuffer());
      const decryptedBuffer = this.decryptBuffer(encryptedBuffer, iv, tag);

      const pathParts = url.pathname.split('/');
      const fileName = pathParts[pathParts.length - 1] || 'document';
      const extension = fileName.split('.').pop()?.toLowerCase() || '';

      let mimeType = 'application/octet-stream';
      if (extension === 'pdf') mimeType = 'application/pdf';
      else if (extension === 'png') mimeType = 'image/png';
      else if (extension === 'jpg' || extension === 'jpeg') mimeType = 'image/jpeg';
      else if (extension === 'doc') mimeType = 'application/msword';
      else if (extension === 'docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

      return { decryptedBuffer, mimeType, fileName };
    } catch (error) {
      console.error('Error downloading and decrypting document:', error);
      throw new InternalServerErrorException('Failed to download or decrypt document.');
    }
  }

  processMediaUrl(url: string | null, backendBaseUrl: string, token?: string): string | null {
    if (!url) return url;

    const endpoint = this.configService.get<string>('IMAGEKIT_URL_ENDPOINT') || '';
    const isImageKit = (endpoint && url.startsWith(endpoint)) || url.includes('ik.imagekit.io/');
    if (!isImageKit) return url;

    if (url.includes('ik-s=')) return url;

    // Encrypted documents (iv + tag) are handled by the frontend's openDocument() utility.
    // We return them as-is so the frontend can route them through the correct proxy.
    if (url.includes('iv=') && url.includes('tag=')) {
      return url;
    }

    try {
      const src = url.split('?')[0];
      return this.imagekit.url({
        src: src,
        signed: true,
        expireSeconds: 3600,
      });
    } catch (error) {
      console.error('Error signing ImageKit URL:', error);
      return url;
    }
  }

  async uploadApplicationDocument(userId: string, file: any): Promise<string> {
    try {
      const originalExt = file.originalname.split('.').pop() || 'jpg';
      const fileName = `${file.originalname.split('.')[0]}_${Date.now()}.${originalExt}`;
      
      const { encrypted, iv, tag } = this.encryptBuffer(file.buffer);

      const response = await this.imagekit.upload({
        file: encrypted,
        fileName: fileName,
        folder: `/requests/${userId}/`,
      });
      return `${response.url}?iv=${iv}&tag=${tag}`;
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

  async updateProfile(userId: string, data: { firstName?: string; lastName?: string; patronymic?: string; phone?: string; address?: string; bio?: string; studentId?: string; faculty?: string; year?: number }) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        patronymic: data.patronymic,
        phone: data.phone,
        address: data.address,
        bio: data.bio,
        name: `${data.firstName || ''} ${data.patronymic || ''} ${data.lastName || ''}`.replace(/\s+/g, ' ').trim(),
      },
      include: { resident: true },
    });

    if (user.role === 'STUDENT' && (data.studentId !== undefined || data.faculty !== undefined || data.year !== undefined)) {
      if (user.resident) {
        await this.prisma.resident.update({
          where: { userId },
          data: {
            studentId: data.studentId,
            faculty: data.faculty,
            year: data.year ? Number(data.year) : null,
          },
        });
      } else {
        await this.prisma.resident.create({
          data: {
            userId,
            studentId: data.studentId,
            faculty: data.faculty,
            year: data.year ? Number(data.year) : null,
          },
        });
      }
    }

    return user;
  }
}
