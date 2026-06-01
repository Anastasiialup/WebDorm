import { Test, TestingModule } from '@nestjs/testing';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './application.service';
import { ApplicationStatus } from '@prisma/client';
import { UploadService } from '../upload/upload.service';

describe('ApplicationController', () => {
  let controller: ApplicationController;
  let service: ApplicationService;

  const mockApplicationService = {
    getMyApplication: jest.fn().mockResolvedValue({}),
    submitApplication: jest.fn().mockResolvedValue({}),
    findAll: jest.fn().mockResolvedValue([]),
    updateStatus: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ApplicationController],
      providers: [
        {
          provide: ApplicationService,
          useValue: mockApplicationService,
        },
        {
          provide: UploadService,
          useValue: { uploadApplicationDocument: jest.fn() }
        }
      ],
    }).compile();

    controller = module.get<ApplicationController>(ApplicationController);
    service = module.get<ApplicationService>(ApplicationService);
  });

  it('should execute all endpoints successfully', async () => {
    await controller.getMy('user-1', 'SETTLEMENT');
    expect(service.getMyApplication).toHaveBeenCalledWith('user-1', 'SETTLEMENT');

    await controller.submit('user-1', { text: 'Application' });
    expect(service.submitApplication).toHaveBeenCalledWith('user-1', { text: 'Application' });

    await controller.findAll();
    expect(service.findAll).toHaveBeenCalled();

    await controller.updateStatus('1', { status: ApplicationStatus.APPROVED, adminNote: 'Ok' });
    expect(service.updateStatus).toHaveBeenCalledWith('1', ApplicationStatus.APPROVED, 'Ok');

    await controller.delete('1');
    expect(service.delete).toHaveBeenCalledWith('1');
  });
});
