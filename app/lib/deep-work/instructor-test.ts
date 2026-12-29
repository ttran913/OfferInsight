/**
 * Instructor-only LiveKit test room. Constants live here so the browser can import them
 * without pulling in livekit-server-sdk.
 */

/** LiveKit room used to check production video sharing. Not a student or pod room. */
export const INSTRUCTOR_TEST_ROOM = 'dwi-test';

/** LiveKit identities in the instructor test room start with this. */
export const INSTRUCTOR_TEST_IDENTITY_PREFIX = 'itest-';

export function isInstructorTestIdentity(identity: string): boolean {
  return identity.startsWith(INSTRUCTOR_TEST_IDENTITY_PREFIX);
}

/** Unique per join so the same instructor can open two tabs. */
export function instructorTestIdentity(instructorId: string, nonce: string): string {
  return `${INSTRUCTOR_TEST_IDENTITY_PREFIX}${instructorId}-${nonce}`;
}
