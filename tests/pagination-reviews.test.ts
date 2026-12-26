import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, emptyEntry } from '../src/data/seed';
import { Database, Entry } from '../src/domain/models';
import { paginate } from '../src/domain/pagination';
import {
  filterReviews,
  initialReviewFilters,
  pendingReviews,
  reviewFilterError,
  reviewModules,
} from '../src/domain/reviews';

function fixture(): Database {
  const db = seed();
  db.entries = Array.from({ length: 17 }, (_, i): Entry => ({
    ...emptyEntry(reviewModules[i % 3], i % 2 ? 'PRJ-4' : 'PRJ-1'),
    id: `REVIEW-${i}`,
    title: i === 4 ? 'Cement unloading' : `Record ${i}`,
    vendor: i === 4 ? 'Invoice supplier' : 'Other supplier',
    amount: 25000 + i,
    date: `2026-12-${10 + (i % 5)}`,
    createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
    createdBy: db.employees[i % 2 ? 2 : 1].id,
  }));
  const base = db.entries[0];
  db.entries.push(
    { ...base, id: 'APPROVED', status: 'Approved' },
    { ...base, id: 'REJECTED', status: 'Rejected' },
    { ...base, id: 'DELETED', deletedAt: '2026-12-01T01:00:00Z' },
    { ...base, id: 'DOCUMENT', module: 'documents' },
    { ...base, id: 'DRAWING', module: 'drawings' },
  );
  return db;
}

test('pagination visits every matching record once and clamps pages after live data shrinks', () => {
  const db = fixture();
  const rows = pendingReviews(db, db.employees[0]);
  const pages = [1, 2, 3, 4].map((page) => paginate(rows, page));
  assert.deepEqual(
    pages.map((p) => p.items.length),
    [5, 5, 5, 2],
  );
  assert.deepEqual(
    pages.flatMap((p) => p.items.map((e) => e.id)),
    rows.map((e) => e.id),
  );
  assert.deepEqual([pages[3].start, pages[3].end, pages[3].pageCount], [16, 17, 4]);
  assert.equal(paginate(rows, 999).page, 4);
  const reduced = paginate(rows.slice(0, 3), 4);
  assert.deepEqual([reduced.page, reduced.pageCount, reduced.start, reduced.end], [1, 1, 1, 3]);
  assert.deepEqual(paginate([], 5).items, []);
  assert.equal(paginate([], 5).start, 0);
  assert.throws(() => paginate(rows, 1, 0), /positive integer/);
});

test('the review preview and queue exclude reviewed, deleted and unsupported records and require actual admin capability', () => {
  const db = fixture();
  const before = db.entries.map((e) => e.id);
  const rows = pendingReviews(db, db.employees[0]);
  assert.equal(rows.length, 17);
  assert.deepEqual(
    rows.slice(0, 5).map((e) => e.id),
    ['REVIEW-16', 'REVIEW-15', 'REVIEW-14', 'REVIEW-13', 'REVIEW-12'],
  );
  assert.deepEqual(pendingReviews(db, db.employees[1]), []);
  assert.deepEqual(pendingReviews(db, { ...db.employees[0], admin: false }), []);
  assert.deepEqual(pendingReviews(db, { ...db.employees[0], active: false }), []);
  assert.deepEqual(pendingReviews(db, undefined), []);
  assert.deepEqual(
    db.entries.map((e) => e.id),
    before,
  );
});

test('review filters combine project, module, employee, inclusive record dates and trimmed search before pagination', () => {
  const db = fixture();
  const filters = {
    ...initialReviewFilters,
    projectId: 'PRJ-1',
    module: 'dpr' as const,
    employeeId: db.employees[1].id,
    from: '2026-12-14',
    to: '2026-12-14',
    search: '  INVOICE SUPPLIER  ',
  };
  assert.deepEqual(
    filterReviews(db, db.employees[0], filters).map((e) => e.id),
    ['REVIEW-4'],
  );
  for (const search of ['Cement', 'REVIEW-4', 'Haridwar', db.employees[1].name])
    assert(
      filterReviews(db, db.employees[0], { ...filters, search }).some((e) => e.id === 'REVIEW-4'),
    );
  const newest = filterReviews(db, db.employees[0], initialReviewFilters);
  const oldest = filterReviews(db, db.employees[0], { ...initialReviewFilters, order: 'oldest' });
  assert.deepEqual(
    oldest.map((e) => e.id),
    newest.map((e) => e.id).reverse(),
  );
  assert.deepEqual(
    paginate(filterReviews(db, db.employees[0], filters), 4).items.map((e) => e.id),
    ['REVIEW-4'],
  );
});

test('invalid or reversed review date ranges show an error instead of returning misleading results', () => {
  const db = fixture();
  for (const filters of [
    { ...initialReviewFilters, from: '2026-02-31' },
    { ...initialReviewFilters, to: '2026-12' },
    { ...initialReviewFilters, from: '2026-12-20', to: '2026-12-10' },
  ]) {
    assert(reviewFilterError(filters));
    assert.deepEqual(filterReviews(db, db.employees[0], filters), []);
  }
});
