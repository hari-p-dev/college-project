import * as repo from './locations.repository';

export class LocationsService {
  async getLocations(tenantId: string, branchId?: string) {
    return repo.findByTenant(tenantId, branchId);
  }

  async createLocation(tenantId: string, data: {
    name: string; address: string; city: string; state: string; zipCode: string;
    description?: string; branchId?: string;
  }) {
    return repo.create({ tenantId, ...data });
  }

  async updateLocation(id: string, tenantId: string, data: {
    name?: string; address?: string; city?: string; state?: string; zipCode?: string;
    description?: string; isActive?: boolean;
  }) {
    const location = await repo.findById(id);
    if (!location) throw Object.assign(new Error('Training location not found'), { status: 404 });
    if (location.tenantId !== tenantId) throw Object.assign(new Error('Unauthorized'), { status: 403 });
    return repo.update(id, data);
  }

  async deleteLocation(id: string, tenantId: string) {
    const location = await repo.findById(id);
    if (!location) throw Object.assign(new Error('Training location not found'), { status: 404 });
    if (location.tenantId !== tenantId) throw Object.assign(new Error('Unauthorized'), { status: 403 });
    return repo.softDelete(id);
  }
}
