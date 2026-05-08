import { DepartmentsRepository } from './departments.repository';

const repo = new DepartmentsRepository();

export class DepartmentsService {
  async create(data: { 
    branchId: string, 
    tenantId: string, 
    deptCode: string, 
    managerName: string, 
    location: string,
    phone?: string,
    email?: string
  }) {
    const existing = await repo.findByCode(data.deptCode, data.tenantId);
    if (existing) {
      throw Object.assign(new Error('Department code already exists in your school'), { status: 400 });
    }

    return repo.create({
      branch: { connect: { id: data.branchId } },
      tenant: { connect: { id: data.tenantId } },
      deptCode: data.deptCode,
      managerName: data.managerName,
      location: data.location,
      phone: data.phone,
      email: data.email,
    });
  }

  async getAll(tenantId: string, branchId?: string) {
    const where: any = { tenantId };
    if (branchId) where.branchId = branchId;
    return repo.findAll(where);
  }

  async getById(id: string, tenantId: string) {
    const dept = await repo.findById(id);
    if (!dept || dept.tenantId !== tenantId) {
      throw Object.assign(new Error('Department not found'), { status: 404 });
    }
    return dept;
  }

  async update(id: string, tenantId: string, data: any) {
    await this.getById(id, tenantId);
    return repo.update(id, data);
  }

  async delete(id: string, tenantId: string) {
    await this.getById(id, tenantId);
    return repo.delete(id);
  }
}
