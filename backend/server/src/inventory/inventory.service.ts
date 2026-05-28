import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.inventory.findMany({
      include: {
        room: {
          select: {
            id: true,
            number: true,
            floor: {
              select: {
                dormitory: { select: { name: true } }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.inventory.findUnique({
      where: { id },
      include: { room: true }
    });
    if (!item) throw new NotFoundException('Inventory item not found');
    return item;
  }

  async create(data: any) {
    return this.prisma.inventory.create({
      data: {
        name: data.name,
        description: data.description,
        category: data.category || 'OTHER',
        status: data.status || 'AVAILABLE',
        roomId: data.roomId || null,
        serialNumber: data.serialNumber || null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        purchasePrice: data.purchasePrice ? Number(data.purchasePrice) : null,
        photoUrl: data.photoUrl || null,
        notes: data.notes || null,
      },
    });
  }

  async update(id: string, data: any) {
    return this.prisma.inventory.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        category: data.category,
        status: data.status,
        roomId: data.roomId || null,
        serialNumber: data.serialNumber || null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        purchasePrice: data.purchasePrice ? Number(data.purchasePrice) : null,
        photoUrl: data.photoUrl,
        notes: data.notes,
      },
    });
  }

  async remove(id: string) {
    return this.prisma.inventory.delete({
      where: { id },
    });
  }
}
