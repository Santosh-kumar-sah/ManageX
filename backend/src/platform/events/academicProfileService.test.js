import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRequiredAcademicSnapshot, validateAcademicRequirements } from './academicProfileService.js';

test('academic requirement choices reject unknown and duplicate fields', () => {
  assert.deepEqual(validateAcademicRequirements(['institution', 'course']), ['institution', 'course']);
  assert.throws(() => validateAcademicRequirements(['institution', 'institution']));
  assert.throws(() => validateAcademicRequirements(['password']));
});

test('required academic details need confirmation and complete saved profile', async () => {
  const client = { query: async () => ({ rows: [{ institution: 'Example University', course: '', study_year: '2' }] }) };
  await assert.rejects(getRequiredAcademicSnapshot(client, 'user-1', ['institution'], false));
  await assert.rejects(getRequiredAcademicSnapshot(client, 'user-1', ['institution', 'course'], true));
  assert.deepEqual(await getRequiredAcademicSnapshot(client, 'user-1', ['institution', 'studyYear'], true), {
    institution: 'Example University', studyYear: '2',
  });
  assert.deepEqual(await getRequiredAcademicSnapshot(client, 'user-1', [], false), {});
});
