/**
 * Which credits count as cast. Announcers, hosts and narrators are performers in the database,
 * but every page lists them with the crew (Walter, 2026-12-18), so the rule lives here, once.
 */
export const CREW_VOICES = new Set(['Announcer', 'Host', 'Narrator']);

/** True for a cast credit: a performing role other than announcer, host or narrator. */
export function isCast(roleName, isPerformer) {
  return Boolean(isPerformer) && !CREW_VOICES.has(roleName);
}

const PLURAL = { Music: 'Music', 'Sound Effects': 'Sound Effects', 'Adapted by': 'Adapted by' };
/** Heading for a crew group: "Writers", "Directors", but "Music", "Sound Effects", "Adapted by". */
export function roleHeading(role, count) {
  if (count <= 1 || PLURAL[role]) return PLURAL[role] || role;
  return `${role}s`;
}

/** Roles in a show's Writers section; every other non-cast credit is Crew (Walter, 2026-12-18). */
export const WRITER_ROLES = new Set(['Writer', 'Adapted by', 'Original Author']);
export const isWriter = (roleName) => WRITER_ROLES.has(roleName);
