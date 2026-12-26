import { Database, Employee, Entry, Module } from './models';
import { canPerformAction, isAdmin } from './permissions';
import { validDate } from './engine';

export const reviewModules = ['expense', 'dpr', 'indent'] as const;
export interface ReviewFilters {
  search: string;
  projectId: string;
  module: Module | 'all';
  employeeId: string;
  from: string;
  to: string;
  order: 'newest' | 'oldest';
}
export const initialReviewFilters: ReviewFilters = {
  search: '',
  projectId: 'all',
  module: 'all',
  employeeId: 'all',
  from: '',
  to: '',
  order: 'newest',
};
export function pendingReviews(db: Pick<Database, 'entries'>, user: Employee | undefined): Entry[] {
  if (!isAdmin(user)) return [];
  return db.entries
    .filter(
      (e) =>
        !e.deletedAt &&
        e.status === 'Waiting' &&
        ((reviewModules as readonly string[]).includes(e.module) ||
          e.module.startsWith('custom-')) &&
        canPerformAction(user, e.projectId, e.module, 'approve'),
    )
    .sort(
      (a, b) =>
        (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || a.id.localeCompare(b.id),
    );
}
export function reviewFilterError(filters: ReviewFilters): string | undefined {
  if ((filters.from && !validDate(filters.from)) || (filters.to && !validDate(filters.to)))
    return 'Enter valid dates in YYYY-MM-DD format.';
  if (filters.from && filters.to && filters.from > filters.to)
    return 'From date must not be after to date.';
}
export function filterReviews(db: Database, user: Employee | undefined, filters: ReviewFilters) {
  if (reviewFilterError(filters)) return [];
  const projects = new Map(db.projects.map((p) => [p.id, p.name]));
  const employees = new Map(db.employees.map((e) => [e.id, e.name]));
  const search = filters.search.trim().toLowerCase();
  const rows = pendingReviews(db, user).filter(
    (e) =>
      (filters.projectId === 'all' || e.projectId === filters.projectId) &&
      (filters.module === 'all' || e.module === filters.module) &&
      (filters.employeeId === 'all' || e.createdBy === filters.employeeId) &&
      (!filters.from || e.date >= filters.from) &&
      (!filters.to || e.date <= filters.to) &&
      `${e.title} ${e.id} ${e.vendor} ${e.category} ${projects.get(e.projectId) || e.projectId} ${employees.get(e.createdBy) || e.createdBy}`
        .toLowerCase()
        .includes(search),
  );
  return filters.order === 'oldest' ? rows.reverse() : rows;
}
