import { Test, TestingModule } from '@nestjs/testing';
import { UploadService } from './upload.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const mockConfigService = {
  get: jest.fn((key: string) => {
    if (key === 'IMAGEKIT_PUBLIC_KEY') return 'public_key';
    if (key === 'IMAGEKIT_PRIVATE_KEY') return 'private_key';
    if (key === 'IMAGEKIT_URL_ENDPOINT') return 'https://ik.imagekit.io/test';
    return null;
  }),
};

const mockPrisma = {
  user: { update: jest.fn() },
};

describe('UploadService', () => {
  let service: UploadService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<UploadService>(UploadService);
    
    // Mock the imagekit instance
    (service as any).imagekit = {
      upload: jest.fn(),
      deleteFile: jest.fn(),
      url: jest.fn(),
    };
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('uploadProfilePhoto', () => {
    it('should upload profile photo and return url', async () => {
      const file = { buffer: Buffer.from('test'), mimetype: 'image/png', originalname: 'test.png' } as Express.Multer.File;
      ((service as any).imagekit.upload as jest.Mock).mockResolvedValue({ url: 'http://image.url' });

      const result = await service.uploadProfilePhoto('u1', file);
      
      expect(result).toBe('http://image.url');
    });
  });

  describe('uploadApplicationDocument', () => {
    it('should throw BadRequestException on upload error', async () => {
      ((service as any).imagekit.upload as jest.Mock).mockRejectedValue(new Error('fail'));
      const file = { buffer: Buffer.from('test'), originalname: 'test.png' } as Express.Multer.File;
      
      await expect(service.uploadApplicationDocument('u1', file)).rejects.toThrow(BadRequestException);
    });

    it('should upload document', async () => {
      const file = { buffer: Buffer.from('test'), originalname: 'test.pdf' } as Express.Multer.File;
      ((service as any).imagekit.upload as jest.Mock).mockResolvedValue({ url: 'http://doc.url' });

      const result = await service.uploadApplicationDocument('u1', file);
      
      expect(result).toContain('http://doc.url');
    });
  });

  it('should execute uncovered branches', async () => {
    // 40-41
    ((service as any).imagekit.upload as jest.Mock).mockRejectedValueOnce(new Error('fail'));
    await expect(service.uploadProfilePhoto('u1', { buffer: Buffer.from('test'), mimetype: 'image/png' })).rejects.toThrow();

    // 48: getEncryptionKey with 64-char key
    const origGet = mockConfigService.get;
    mockConfigService.get = jest.fn((key: string) => {
      if (key === 'DOCUMENT_ENCRYPTION_KEY') return '0'.repeat(64);
      return null;
    });
    ((service as any).imagekit.upload as jest.Mock).mockResolvedValueOnce({ url: 'url' });
    await service.uploadApplicationDocument('u1', { buffer: Buffer.from('test'), originalname: 'test.pdf' });
    mockConfigService.get = origGet;

    // verifyDocumentAccess
    expect(await service.verifyDocumentAccess('url', 'u1', 'ADMIN')).toBe(true);
    expect(await service.verifyDocumentAccess('url', 'u1', 'USER')).toBe(false);
    expect(await service.verifyDocumentAccess('/requests/u1/doc.pdf', 'u1', 'USER')).toBe(true);
    
    (service as any).prisma.resident = { findUnique: jest.fn().mockResolvedValue({ room: { floor: { dormitoryId: 'd1' } } }) };
    (service as any).prisma.user.findUnique = jest.fn().mockResolvedValue({ managedDormitories: [{ id: 'd1' }] });
    expect(await service.verifyDocumentAccess('/requests/u2/doc.pdf', 'u1', 'WATCHMAN')).toBe(true);
    
    (service as any).prisma.resident.findUnique.mockResolvedValue(null);
    (service as any).prisma.application = { findFirst: jest.fn().mockResolvedValue({ room: { floor: { dormitoryId: 'd2' } } }) };
    (service as any).prisma.user.findUnique = jest.fn().mockResolvedValue({ managedDormitories: [{ id: 'd2' }] });
    expect(await service.verifyDocumentAccess('/requests/u2/doc.pdf', 'u1', 'WATCHMAN')).toBe(true);
    
    (service as any).prisma.application.findFirst.mockResolvedValue(null);
    expect(await service.verifyDocumentAccess('/requests/u2/doc.pdf', 'u1', 'WATCHMAN')).toBe(false);

    // downloadAndDecryptDocument
    await expect(service.downloadAndDecryptDocument('http://test.com')).rejects.toThrow();
    
    const { encrypted, iv, tag } = (service as any).encryptBuffer(Buffer.from('test'));
    const globalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(encrypted)
    });
    ((service as any).imagekit.url as jest.Mock).mockReturnValue('http://signed.url');

    await service.downloadAndDecryptDocument(`http://test.com/file.pdf?iv=${iv}&tag=${tag}`);
    await service.downloadAndDecryptDocument(`http://test.com/file.png?iv=${iv}&tag=${tag}`);
    await service.downloadAndDecryptDocument(`http://test.com/file.jpg?iv=${iv}&tag=${tag}`);
    await service.downloadAndDecryptDocument(`http://test.com/file.doc?iv=${iv}&tag=${tag}`);
    await service.downloadAndDecryptDocument(`http://test.com/file.docx?iv=${iv}&tag=${tag}`);
    await service.downloadAndDecryptDocument(`http://test.com/file?iv=${iv}&tag=${tag}`);
    
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 });
    await expect(service.downloadAndDecryptDocument(`http://test.com/file.pdf?iv=${iv}&tag=${tag}`)).rejects.toThrow();
    global.fetch = globalFetch;

    // processMediaUrl
    expect(service.processMediaUrl(null, 'base')).toBeNull();
    expect(service.processMediaUrl('http://other.com', 'base')).toBe('http://other.com');
    expect(service.processMediaUrl('https://ik.imagekit.io/test?ik-s=123', 'base')).toBe('https://ik.imagekit.io/test?ik-s=123');
    expect(service.processMediaUrl('https://ik.imagekit.io/test?iv=1&tag=2', 'base')).toBe('https://ik.imagekit.io/test?iv=1&tag=2');
    
    ((service as any).imagekit.url as jest.Mock).mockImplementationOnce(() => { throw new Error('fail'); });
    expect(service.processMediaUrl('https://ik.imagekit.io/test', 'base')).toBe('https://ik.imagekit.io/test');

    ((service as any).imagekit.url as jest.Mock).mockReturnValue('signed_url');
    expect(service.processMediaUrl('https://ik.imagekit.io/test', 'base')).toBe('signed_url');

    // uploadAdImage
    ((service as any).imagekit.upload as jest.Mock).mockResolvedValue({ url: 'url' });
    expect(await service.uploadAdImage({ buffer: Buffer.from('test'), mimetype: 'image/png' })).toBe('url');
    ((service as any).imagekit.upload as jest.Mock).mockRejectedValueOnce(new Error('fail'));
    await expect(service.uploadAdImage({ buffer: Buffer.from('test'), mimetype: '' })).rejects.toThrow();

    // uploadCommonRoomImage
    ((service as any).imagekit.upload as jest.Mock).mockResolvedValue({ url: 'url' });
    expect(await service.uploadCommonRoomImage({ buffer: Buffer.from('test'), mimetype: 'image/png' })).toBe('url');
    ((service as any).imagekit.upload as jest.Mock).mockRejectedValueOnce(new Error('fail'));
    await expect(service.uploadCommonRoomImage({ buffer: Buffer.from('test'), mimetype: '' })).rejects.toThrow();

    // uploadDormitoryImage
    ((service as any).imagekit.upload as jest.Mock).mockResolvedValue({ url: 'url' });
    expect(await service.uploadDormitoryImage({ buffer: Buffer.from('test'), mimetype: 'image/png' })).toBe('url');
    ((service as any).imagekit.upload as jest.Mock).mockRejectedValueOnce(new Error('fail'));
    await expect(service.uploadDormitoryImage({ buffer: Buffer.from('test'), mimetype: '' })).rejects.toThrow();

    // updateProfile
    (service as any).prisma.user.update = jest.fn().mockResolvedValue({ id: 'u1' });
    await service.updateProfile('u1', { firstName: 'A', lastName: 'B' });
  });
});
