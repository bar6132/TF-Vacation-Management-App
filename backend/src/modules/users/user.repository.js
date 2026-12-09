import { UserSchema } from '../../db/entities.js';

export class UserRepository {
  constructor(manager) {
    this.repo = manager.getRepository(UserSchema);
  }

  findById(id) {
    return this.repo.findOneBy({ id });
  }

  findByEmail(email) {
    return this.repo.findOneBy({ email });
  }

  findByRole(role) {
    return this.repo.find({ where: { role }, order: { name: 'ASC' } });
  }

  list() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  create(data) {
    return this.repo.save(this.repo.create(data));
  }
}
