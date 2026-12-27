import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyEntry } from '../src/data/seed';
import { uploadPayload } from '../src/services/upload-payload';

test('file uploads exclude report fields, local photos and state-machine metadata', () => {
  const file = { uri: 'file:///private/photo.jpg', name: 'photo.jpg', type: 'image/jpeg', size: 4 };
  const entry = {
    ...emptyEntry('dpr', 'PRJ-1'),
    title: 'Daily report',
    photos: [file],
    fields: { tomorrow: 'Continue work' },
  };
  const payload = uploadPayload(entry, file, 'dGVzdA==');
  assert.deepEqual(payload, {
    projectId: 'PRJ-1',
    module: 'dpr',
    category: entry.category,
    name: 'photo.jpg',
    type: 'image/jpeg',
    base64: 'dGVzdA==',
  });
  assert.equal(JSON.stringify(payload).includes('file:///'), false);
  assert.equal(entry.photos[0], file);
  assert.equal(entry.fields.tomorrow, 'Continue work');
});
