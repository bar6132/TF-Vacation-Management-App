import { EntitySchema } from 'typeorm';
import { STATUS } from '../shared/constants.js';

const id = { primary: true, type: 'int', generated: true };

export const UserSchema = new EntitySchema({
  name: 'User',
  tableName: 'users',
  columns: {
    id,
    name: { type: 'varchar', length: 120 },
    email: { type: 'varchar', length: 200, unique: true },
    passwordHash: { type: 'varchar', length: 100 },
    role: { type: 'varchar', length: 20 },
  },
});

export const VacationSchema = new EntitySchema({
  name: 'Vacation',
  tableName: 'vacations',
  columns: {
    id,
    userId: { type: 'int' },
    // `date` columns come back as 'YYYY-MM-DD' strings: no timezone surprises.
    startDate: { type: 'date' },
    endDate: { type: 'date' },
    reason: { type: 'text', nullable: true },
    status: { type: 'varchar', length: 20, default: STATUS.PENDING },
    reviewerId: { type: 'int', nullable: true },
    reviewComment: { type: 'text', nullable: true },
    reviewedAt: { type: 'timestamptz', nullable: true },
    createdAt: { type: 'timestamptz', createDate: true },
    updatedAt: { type: 'timestamptz', updateDate: true },
  },
  relations: {
    user: {
      type: 'many-to-one',
      target: 'User',
      joinColumn: { name: 'userId' },
      onDelete: 'CASCADE',
    },
  },
  indices: [{ columns: ['userId'] }, { columns: ['status'] }, { columns: ['startDate', 'endDate'] }],
});

/** Audit rows are intentionally NOT linked by FK: history survives a cancelled (deleted) request. */
export const AuditSchema = new EntitySchema({
  name: 'VacationAudit',
  tableName: 'vacation_audit',
  columns: {
    id,
    vacationId: { type: 'int' },
    actorId: { type: 'int' },
    actorName: { type: 'varchar', length: 120 },
    action: { type: 'varchar', length: 30 },
    comment: { type: 'text', nullable: true },
    createdAt: { type: 'timestamptz', createDate: true },
  },
  indices: [{ columns: ['vacationId'] }],
});

export const NotificationSchema = new EntitySchema({
  name: 'Notification',
  tableName: 'notifications',
  columns: {
    id,
    userId: { type: 'int' },
    message: { type: 'text' },
    vacationId: { type: 'int', nullable: true },
    readAt: { type: 'timestamptz', nullable: true },
    createdAt: { type: 'timestamptz', createDate: true },
  },
  indices: [{ columns: ['userId'] }],
});

export const entities = [UserSchema, VacationSchema, AuditSchema, NotificationSchema];
