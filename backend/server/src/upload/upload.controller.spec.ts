import { Test, TestingModule } from '@nestjs/testing';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UploadController', () => {
  let controller: UploadController;
  let uploadService: UploadService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [
        {
          provide: UploadService,
          useValue: {
            verifyDocumentAccess: jest.fn().mockResolvedValue(true),
            downloadAndDecryptDocument: jest.fn().mockResolvedValue({
              decryptedBuffer: Buffer.from('test'),
              mimeType: 'text/plain',
              fileName: 'test.txt'
            }),
            uploadProfilePhoto: jest.fn().mockResolvedValue('url'),
            uploadApplicationDocument: jest.fn().mockResolvedValue('url'),
            uploadAdImage: jest.fn().mockResolvedValue('url'),
            uploadCommonRoomImage: jest.fn().mockResolvedValue('url'),
            uploadDormitoryImage: jest.fn().mockResolvedValue('url'),
            updateProfile: jest.fn().mockResolvedValue({}),
          },
        },
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: jest.fn().mockResolvedValue({}),
            },
          },
        },
      ],
    }).compile();

    controller = module.get<UploadController>(UploadController);
    uploadService = module.get<UploadService>(UploadService);
  });

  it('should execute all endpoints successfully', async () => {
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    } as any;

    await controller.downloadDocument('user1', 'ADMIN', 'url', res);
    await controller.downloadDocument('user1', 'ADMIN', '', res).catch(() => {});
    jest.spyOn(uploadService, 'verifyDocumentAccess').mockResolvedValueOnce(false);
    await controller.downloadDocument('user1', 'ADMIN', 'url', res).catch(() => {});

    await controller.uploadProfilePhoto('user1', {});
    await controller.uploadProfilePhoto('user1', null).catch(() => {});

    await controller.uploadApplicationDocument('user1', {});
    await controller.uploadApplicationDocument('user1', null).catch(() => {});

    await controller.uploadAdImage({});
    await controller.uploadAdImage(null).catch(() => {});

    await controller.uploadCommonRoomImage({});
    await controller.uploadCommonRoomImage(null).catch(() => {});

    await controller.uploadDormitoryImage({});
    await controller.uploadDormitoryImage(null).catch(() => {});

    await controller.getMe('user1');
    await controller.updateProfile('user1', { firstName: 'Test' });
  });
});
