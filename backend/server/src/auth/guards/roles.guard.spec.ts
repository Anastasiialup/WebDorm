import { RolesGuard } from './roles.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflectorMock: jest.Mocked<Reflector>;
  
  beforeEach(() => {
    reflectorMock = {
      getAllAndOverride: jest.fn(),
    } as any;
    guard = new RolesGuard(reflectorMock);
  });

  it('should allow access if no roles are required', () => {
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);
    
    const contextMock: any = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ user: { role: Role.STUDENT } })
      })
    };

    expect(guard.canActivate(contextMock)).toBe(true);
  });

  it('should allow access if user has required role', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    
    const contextMock: any = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ user: { role: Role.ADMIN } })
      })
    };

    expect(guard.canActivate(contextMock)).toBe(true);
  });

  it('should throw ForbiddenException if user lacks required role', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    
    const contextMock: any = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ user: { role: Role.STUDENT } })
      })
    };

    expect(() => guard.canActivate(contextMock)).toThrow(ForbiddenException);
  });

  it('should throw ForbiddenException if no user in request', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    
    const contextMock: any = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({})
      })
    };

    expect(() => guard.canActivate(contextMock)).toThrow(ForbiddenException);
  });
});
