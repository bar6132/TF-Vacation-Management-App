import { AuditSchema } from '../../db/entities.js';

export class AuditRepository {
  constructor(manager) {
    this.repo = manager.getRepository(AuditSchema);
  }

  add(entry) {
    return this.repo.save(this.repo.create(entry));
  }

  findByVacation(vacationId) {
    return this.repo.find({ where: { vacationId }, order: { createdAt: 'ASC', id: 'ASC' } });
  }
}
