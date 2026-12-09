import { IsNull } from 'typeorm';
import { NotificationSchema } from '../../db/entities.js';

export class NotificationRepository {
  constructor(manager) {
    this.repo = manager.getRepository(NotificationSchema);
  }

  add(data) {
    return this.repo.save(this.repo.create(data));
  }

  findForUser(userId, limit = 30) {
    return this.repo.find({ where: { userId }, order: { createdAt: 'DESC', id: 'DESC' }, take: limit });
  }

  async markAllRead(userId) {
    await this.repo.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }
}
