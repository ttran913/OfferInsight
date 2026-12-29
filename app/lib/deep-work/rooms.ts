/**
 * The instructor Rooms view: live pods with who's connected, sharing and unmuted, pod chat
 * logs, reports, and the instructor actions (drop in, mute a student, remove from the pod).
 * Live state comes from LiveKit's server API; everything else from the database.
 */
import { RoomServiceClient, TrackSource, type ParticipantInfo } from 'livekit-server-sdk';
import { INSTRUCTOR_TEST_ROOM } from '@/app/lib/deep-work/instructor-test';
import { DEEP_WORK_LATE_GRACE_MINUTES } from '@/app/lib/deep-work/instructor-view';
import { livekitConfig } from '@/app/lib/deep-work/livekit';
import { livekitApiHost } from '@/app/lib/deep-work/pod-chat';
import { isObserverIdentity } from '@/app/lib/deep-work/pod-chat-shared';
import { PRACTICE_SLOT_KEY, sessionSlotLabel } from '@/app/lib/deep-work/sessions';
import { prisma } from '@/db';

export type InstructorPodMember = {
  userId: string;
  sessionId: string;
  name: string;
  /** Still in the session (not ended, not removed) */
  active: boolean;
  removed: boolean;
  /** Minutes late, past the grace period; null if on time */
  lateMinutes: number | null;
  /** The plan they wrote with the AI host this session; null until saved */
  plan: string | null;
  /** Live from LiveKit; null when LiveKit couldn't be reached */
  connected: boolean | null;
  sharing: boolean | null;
  micOn: boolean | null;
};

export type InstructorPodView = {
  id: string;
  slotLabel: string;
  scheduledStart: string;
  practice: boolean;
  members: InstructorPodMember[];
  /** Instructors connected to the pod right now */
  observers: number;
  messageCount: number;
};

export type InstructorTestRoomParticipant = {
  identity: string;
  name: string;
  sharing: boolean;
  micOn: boolean;
};

export type InstructorTestRoomOccupancy = {
  /** False when LiveKit couldn't be reached; participants is then null */
  reachable: boolean;
  participants: InstructorTestRoomParticipant[] | null;
};

export type InstructorReportView = {
  id: string;
  createdAt: string;
  podId: string;
  reporterName: string;
  reportedName: string;
  messageText: string | null;
  reason: string | null;
  slackSent: boolean;
};

export type InstructorPodLogMessage = {
  id: string;
  authorIdentity: string;
  authorName: string;
  /** Instructors still see the text of removed messages */
  content: string;
  removed: boolean;
  removedBy: string | null;
  createdAt: string;
};

export type InstructorPodLog = {
  id: string;
  slotLabel: string;
  scheduledStart: string;
  members: { userId: string; name: string; removed: boolean }[];
  messages: InstructorPodLogMessage[];
};

export const RECENT_REPORTS = 20;

function roomClient() {
  const config = livekitConfig();
  return config ? new RoomServiceClient(livekitApiHost(config.url), config.apiKey, config.apiSecret) : null;
}

type LiveState = { connected: true; sharing: boolean; micOn: boolean; micTrackSid: string | null };

/** Who is in a LiveKit room right now, by identity. Null when LiveKit can't be reached. */
export function liveStateFromParticipants(participants: ParticipantInfo[]): {
  byIdentity: Map<string, LiveState>;
  observers: number;
} {
  const byIdentity = new Map<string, LiveState>();
  let observers = 0;
  for (const p of participants) {
    if (isObserverIdentity(p.identity)) {
      observers += 1;
      continue;
    }
    const screen = p.tracks.find((t) => t.source === TrackSource.SCREEN_SHARE);
    const mic = p.tracks.find((t) => t.source === TrackSource.MICROPHONE && !t.muted);
    byIdentity.set(p.identity, {
      connected: true,
      sharing: Boolean(screen && !screen.muted),
      micOn: Boolean(mic),
      micTrackSid: mic?.sid ?? null,
    });
  }
  return { byIdentity, observers };
}

/** Who is in the instructor test room right now. Every identity in that room is an instructor. */
export function testRoomOccupancyFromParticipants(participants: ParticipantInfo[]): InstructorTestRoomParticipant[] {
  return participants.map((p) => {
    const screen = p.tracks.find((t) => t.source === TrackSource.SCREEN_SHARE);
    const mic = p.tracks.find((t) => t.source === TrackSource.MICROPHONE && !t.muted);
    return {
      identity: p.identity,
      name: p.name || 'Instructor',
      sharing: Boolean(screen && !screen.muted),
      micOn: Boolean(mic),
    };
  });
}

async function roomParticipants(client: RoomServiceClient | null, room: string): Promise<ParticipantInfo[] | null> {
  if (!client) return null;
  try {
    return await client.listParticipants(room);
  } catch (error) {
    // A room nobody has joined yet doesn't exist on LiveKit.
    if (String(error).toLowerCase().includes('not found')) return [];
    console.error('Deep Work: could not list pod participants', error);
    return null;
  }
}

function lateMinutes(startedAt: Date, scheduledStart: Date, practice: boolean): number | null {
  if (practice) return null;
  const minutes = Math.floor((startedAt.getTime() - scheduledStart.getTime()) / 60_000);
  return minutes > DEEP_WORK_LATE_GRACE_MINUTES ? minutes : null;
}

/** Who is connected in the instructor test room. Null participants when LiveKit can't be reached. */
export async function listInstructorTestRoom(): Promise<InstructorTestRoomOccupancy> {
  const live = await roomParticipants(roomClient(), INSTRUCTOR_TEST_ROOM);
  if (!live) return { reachable: false, participants: null };
  return { reachable: true, participants: testRoomOccupancyFromParticipants(live) };
}

/** Pods with at least one student still in the session. */
export async function listLivePods(now = new Date()): Promise<InstructorPodView[]> {
  const pods = await prisma.deepWorkPod.findMany({
    where: { sessions: { some: { status: { not: 'COMPLETED' }, scheduledEnd: { gt: now } } } },
    orderBy: [{ scheduledStart: 'asc' }, { createdAt: 'asc' }],
    include: {
      sessions: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          userId: true,
          status: true,
          startedAt: true,
          scheduledStart: true,
          scheduledEnd: true,
          podRemovedAt: true,
          plan: true,
          user: { select: { name: true } },
        },
      },
      _count: { select: { messages: true } },
    },
  });
  const client = roomClient();
  const live = await Promise.all(pods.map((pod) => roomParticipants(client, pod.livekitRoom)));
  return pods.map((pod, i) => {
    const state = live[i] ? liveStateFromParticipants(live[i]!) : null;
    const practice = pod.slotKey === PRACTICE_SLOT_KEY;
    return {
      id: pod.id,
      slotLabel: sessionSlotLabel(pod.slotKey),
      scheduledStart: pod.scheduledStart.toISOString(),
      practice,
      observers: state?.observers ?? 0,
      messageCount: pod._count.messages,
      members: pod.sessions.map((s) => {
        const removed = Boolean(s.podRemovedAt);
        const person = removed ? undefined : state?.byIdentity.get(s.userId);
        return {
          userId: s.userId,
          sessionId: s.id,
          name: s.user.name ?? 'Student',
          active: s.status === 'ACTIVE' && s.scheduledEnd.getTime() > now.getTime() && !removed,
          removed,
          lateMinutes: lateMinutes(s.startedAt, s.scheduledStart, practice),
          plan: s.plan ?? null,
          connected: state ? Boolean(person) : null,
          sharing: state ? (person?.sharing ?? false) : null,
          micOn: state ? (person?.micOn ?? false) : null,
        };
      }),
    };
  });
}

async function namesById(ids: string[]): Promise<Map<string, string>> {
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, name: true } });
  return new Map(users.map((u) => [u.id, u.name ?? 'Student']));
}

/** The newest student reports, newest first. */
export async function listRecentReports(limit = RECENT_REPORTS): Promise<InstructorReportView[]> {
  const reports = await prisma.deepWorkReport.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
  if (reports.length === 0) return [];
  const messageIds = reports.map((r) => r.messageId).filter((id): id is string => Boolean(id));
  const [names, messages] = await Promise.all([
    namesById(reports.flatMap((r) => [r.reporterUserId, r.reportedUserId])),
    messageIds.length
      ? prisma.deepWorkPodMessage.findMany({ where: { id: { in: messageIds } }, select: { id: true, content: true } })
      : Promise.resolve([]),
  ]);
  const text = new Map(messages.map((m) => [m.id, m.content]));
  return reports.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    podId: r.podId,
    reporterName: names.get(r.reporterUserId) ?? 'Student',
    reportedName: names.get(r.reportedUserId) ?? 'Student',
    messageText: r.messageId ? (text.get(r.messageId) ?? null) : null,
    reason: r.reason,
    slackSent: r.slackSentAt !== null,
  }));
}

/** A pod's whole chat for instructors, including the text of removed messages. */
export async function podLog(podId: string): Promise<InstructorPodLog | null> {
  const pod = await prisma.deepWorkPod.findUnique({
    where: { id: podId },
    include: {
      sessions: { orderBy: { createdAt: 'asc' }, select: { userId: true, podRemovedAt: true, user: { select: { name: true } } } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!pod) return null;
  const names = new Map(pod.sessions.map((s) => [s.userId, s.user.name ?? 'Student']));
  return {
    id: pod.id,
    slotLabel: sessionSlotLabel(pod.slotKey),
    scheduledStart: pod.scheduledStart.toISOString(),
    members: pod.sessions.map((s) => ({ userId: s.userId, name: names.get(s.userId)!, removed: Boolean(s.podRemovedAt) })),
    messages: pod.messages.map((m) => ({
      id: m.id,
      authorIdentity: m.userId,
      authorName: m.authorName ?? names.get(m.userId) ?? 'Student',
      content: m.content,
      removed: m.deletedAt !== null,
      removedBy: m.deletedBy,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

/** Mute a student's mic in their pod. They can unmute again; the room page tells them an instructor muted them. */
export async function muteMember(podId: string, userId: string): Promise<'muted' | 'not_found' | 'not_connected' | 'mic_off'> {
  const pod = await prisma.deepWorkPod.findUnique({ where: { id: podId }, select: { livekitRoom: true } });
  if (!pod) return 'not_found';
  const client = roomClient();
  const participants = await roomParticipants(client, pod.livekitRoom);
  const person = participants ? liveStateFromParticipants(participants).byIdentity.get(userId) : undefined;
  if (!client || !person) return 'not_connected';
  if (!person.micTrackSid) return 'mic_off';
  await client.mutePublishedTrack(pod.livekitRoom, userId, person.micTrackSid, true);
  return 'muted';
}

/**
 * Take a student out of their pod: they finish the session solo with the AI host and are
 * not paired again. Their partner stays in the pod alone.
 */
export async function removeMember(podId: string, userId: string, instructorUsername: string): Promise<boolean> {
  const session = await prisma.deepWorkSession.findFirst({
    where: { podId, userId },
    select: { id: true, podRemovedAt: true, pod: { select: { livekitRoom: true } } },
  });
  if (!session) return false;
  if (!session.podRemovedAt) {
    await prisma.deepWorkSession.update({
      where: { id: session.id },
      data: { podRemovedAt: new Date(), podRemovedBy: instructorUsername },
    });
  }
  const room = session.pod?.livekitRoom;
  const client = roomClient();
  if (client && room) {
    await client.removeParticipant(room, userId).catch(() => {}); // not connected right now is fine
  }
  return true;
}
