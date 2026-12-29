import { randomUUID } from 'crypto';
import { AccessToken, TrackSource } from 'livekit-server-sdk';
import { INSTRUCTOR_TEST_ROOM, instructorTestIdentity } from '@/app/lib/deep-work/instructor-test';
import { OBSERVER_IDENTITY_PREFIX } from '@/app/lib/deep-work/pod-chat-shared';

export { INSTRUCTOR_TEST_ROOM };

export type LivekitConfig = { url: string; apiKey: string; apiSecret: string };

/** LiveKit settings from env, or null when any of them is missing. */
export function livekitConfig(env: NodeJS.ProcessEnv = process.env): LivekitConfig | null {
  const url = env.LIVEKIT_URL?.trim();
  const apiKey = env.LIVEKIT_API_KEY?.trim();
  const apiSecret = env.LIVEKIT_API_SECRET?.trim();
  if (!url || !apiKey || !apiSecret) return null;
  return { url, apiKey, apiSecret };
}

/**
 * A token that lets one student into their room (their pod's, or their session's own)
 * and publish a screen share and their mic (no camera). They can subscribe to their
 * partner's screen and audio.
 * It expires 30 minutes after the session's end.
 */
export async function createRoomToken(
  config: LivekitConfig,
  params: { room: string; identity: string; name: string | null; scheduledEnd: Date },
  now = new Date()
): Promise<string> {
  const secondsLeft = Math.floor((params.scheduledEnd.getTime() - now.getTime()) / 1000);
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: params.identity,
    name: params.name ?? undefined,
    ttl: Math.max(secondsLeft, 0) + 30 * 60,
  });
  token.addGrant({
    roomJoin: true,
    room: params.room,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.SCREEN_SHARE, TrackSource.MICROPHONE],
  });
  return token.toJwt();
}

/**
 * A token for an instructor dropping in on a pod: they see the students' screens and can
 * turn on their own mic. They can't share a screen or send data. Valid for 3 hours.
 */
export async function createObserverToken(
  config: LivekitConfig,
  params: { room: string; instructorId: string; name: string }
): Promise<string> {
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: `${OBSERVER_IDENTITY_PREFIX}${params.instructorId}`,
    name: params.name,
    ttl: 3 * 60 * 60,
  });
  token.addGrant({
    roomJoin: true,
    room: params.room,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.MICROPHONE],
  });
  return token.toJwt();
}

/**
 * A token for the instructor test room: same publish grants as a student (screen share
 * and mic). Each join gets a unique identity so one instructor can open two tabs.
 * Valid for 3 hours.
 */
export async function createInstructorTestToken(
  config: LivekitConfig,
  params: { instructorId: string; name: string; nonce?: string }
): Promise<string> {
  const identity = instructorTestIdentity(params.instructorId, params.nonce ?? randomUUID());
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity,
    name: params.name,
    ttl: 3 * 60 * 60,
  });
  token.addGrant({
    roomJoin: true,
    room: INSTRUCTOR_TEST_ROOM,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.SCREEN_SHARE, TrackSource.MICROPHONE],
  });
  return token.toJwt();
}
