import { withTenantTransaction } from '../database/transaction.js';
import { ValidationError } from '../common/errors.js';

export const ACADEMIC_FIELDS = ['institution', 'course', 'studyYear'];

export function validateAcademicRequirements(fields) {
  if (!Array.isArray(fields) || fields.some((field) => !ACADEMIC_FIELDS.includes(field)) || new Set(fields).size !== fields.length) {
    throw new ValidationError('Choose valid academic fields without duplicates.');
  }
  return fields;
}

function formatProfile(row) {
  return {
    institution: row?.institution || '',
    course: row?.course || '',
    studyYear: row?.study_year || '',
  };
}

export async function getAcademicProfile(userId) {
  return withTenantTransaction({ userId }, async (client) => {
    const result = await client.query('SELECT institution, course, study_year FROM participant_profiles WHERE user_id = $1', [userId]);
    return formatProfile(result.rows[0]);
  });
}

export async function saveAcademicProfile(userId, profile) {
  return withTenantTransaction({ userId }, async (client) => {
    const result = await client.query(
      `INSERT INTO participant_profiles (user_id, institution, course, study_year)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET institution = EXCLUDED.institution,
         course = EXCLUDED.course, study_year = EXCLUDED.study_year, updated_at = now()
       RETURNING institution, course, study_year`,
      [userId, profile.institution || null, profile.course || null, profile.studyYear || null]
    );
    return formatProfile(result.rows[0]);
  });
}

export async function getRequiredAcademicSnapshot(client, userId, fields, confirmed) {
  if (!fields?.length) return {};
  if (!confirmed) throw new ValidationError('Review and confirm your academic details before joining this event.');
  const result = await client.query('SELECT institution, course, study_year FROM participant_profiles WHERE user_id = $1', [userId]);
  const profile = formatProfile(result.rows[0]);
  const missing = fields.filter((field) => !profile[field]?.trim());
  if (missing.length) throw new ValidationError('Complete the required academic details before joining this event.', missing.map((field) => ({ field, message: 'Required for this event' })));
  return Object.fromEntries(fields.map((field) => [field, profile[field]]));
}
