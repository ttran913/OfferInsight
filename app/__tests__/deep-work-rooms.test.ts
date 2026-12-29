const listParticipants = jest.fn();
const mutePublishedTrack = jest.fn(() => Promise.resolve({}));
const removeParticipant = jest.fn(() => Promise.resolve());
jest.mock('livekit-server-sdk', () => {
  const actual = jest.requireActual('livekit-server-sdk');
  return { ...actual, RoomServiceClient: jest.fn(() => ({ listParticipants, mutePublishedTrack, removeParticipant })) };
});
jest.mock('@/db', () => ({
  prisma: {
    deepWorkPod: { findMany: jest.fn(), findUnique: jest.fn() },
    deepWorkSession: { findFirst: jest.fn(), update: jest.fn() },
    deepWorkReport: { findMany: jest.fn() },
    deepWorkPodMessage: { findMany: jest.fn() },
    user: { findMany: jest.fn() },
  },
}));

import { TrackSource } from 'livekit-server-sdk';
import {
  listInstructorTestRoom,
  listLivePods,
  listRecentReports,
  liveStateFromParticipants,
  muteMember,
  podLog,
  removeMember,
  testRoomOccupancyFromParticipants,
} from '@/app/lib/deep-work/rooms';
import { prisma } from '@/db';

const db = prisma as unknown as {
  deepWorkPod: { findMany: jest.Mock; findUnique: jest.Mock };
  deepWorkSession: { findFirst: jest.Mock; update: jest.Mock };
  deepWorkReport: { findMany: jest.Mock };
  deepWorkPodMessage: { findMany: jest.Mock };
  user: { findMany: jest.Mock };
};

const ENV = { ...process.env };
const START = new Date('2026-12-02T03:00:00Z');
const END = new Date('2026-12-02T05:00:00Z');
const NOW = new Date('2026-12-02T03:30:00Z');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function participant(identity: string, tracks: Array<{ sid: string; source: TrackSource; muted?: boolean }>): any {
  return { identity, tracks: tracks.map((t) => ({ muted: false, ...t })) };
}

function memberRow(userId: string, overrides: Record<string, unknown> = {}) {
  return {
    id: `s-${userId}`,
    userId,
    status: 'ACTIVE',
    startedAt: START,
    scheduledStart: START,
    scheduledEnd: END,
    podRemovedAt: null,
    user: { name: userId === 'u1' ? 'Sam Lee' : 'Maya Chen' },
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  process.env = { ...ENV, LIVEKIT_URL: 'wss://x.livekit.cloud', LIVEKIT_API_KEY: 'k', LIVEKIT_API_SECRET: 's' };
});

afterAll(() => {
  process.env = ENV;
});

describe('liveStateFromParticipants', () => {
  it('reads sharing and unmuted mics, and counts instructors separately', () => {
    const { byIdentity, observers } = liveStateFromParticipants([
      participant('u1', [
        { sid: 'TR_s', source: TrackSource.SCREEN_SHARE },
        { sid: 'TR_m', source: TrackSource.MICROPHONE },
      ]),
      participant('u2', [{ sid: 'TR_m2', source: TrackSource.MICROPHONE, muted: true }]),
      participant('instructor-i1', [{ sid: 'TR_i', source: TrackSource.MICROPHONE }]),
    ]);
    expect(observers).toBe(1);
    expect(byIdentity.get('u1')).toEqual({ connected: true, sharing: true, micOn: true, micTrackSid: 'TR_m' });
    expect(byIdentity.get('u2')).toEqual({ connected: true, sharing: false, micOn: false, micTrackSid: null });
    expect(byIdentity.has('instructor-i1')).toBe(false);
  });
});

describe('testRoomOccupancyFromParticipants', () => {
  it('reads every instructor in the test room, including sharing and mics', () => {
    expect(
      testRoomOccupancyFromParticipants([
        {
          identity: 'itest-i1-a',
          name: 'Instructor (Utsab)',
          tracks: [
            { sid: 'TR_s', source: TrackSource.SCREEN_SHARE, muted: false },
            { sid: 'TR_m', source: TrackSource.MICROPHONE, muted: false },
          ],
        },
        { identity: 'itest-i1-b', name: '', tracks: [{ sid: 'TR_m2', source: TrackSource.MICROPHONE, muted: true }] },
      ] as never)
    ).toEqual([
      { identity: 'itest-i1-a', name: 'Instructor (Utsab)', sharing: true, micOn: true },
      { identity: 'itest-i1-b', name: 'Instructor', sharing: false, micOn: false },
    ]);
  });
});

describe('listInstructorTestRoom', () => {
  it('lists who is in dwi-test', async () => {
    listParticipants.mockResolvedValue([
      {
        identity: 'itest-i1-a',
        name: 'Instructor (Utsab)',
        tracks: [{ sid: 'TR_s', source: TrackSource.SCREEN_SHARE, muted: false }],
      },
    ]);
    expect(await listInstructorTestRoom()).toEqual({
      reachable: true,
      participants: [{ identity: 'itest-i1-a', name: 'Instructor (Utsab)', sharing: true, micOn: false }],
    });
    expect(listParticipants).toHaveBeenCalledWith('dwi-test');
  });

  it('treats a room nobody has joined as empty', async () => {
    listParticipants.mockRejectedValue(new Error('room not found'));
    expect(await listInstructorTestRoom()).toEqual({ reachable: true, participants: [] });
  });

  it("shows unreachable when LiveKit can't be reached", async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    listParticipants.mockRejectedValue(new Error('timeout'));
    expect(await listInstructorTestRoom()).toEqual({ reachable: false, participants: null });
  });
});

describe('listLivePods', () => {
  it('lists pods with live state, Late, removed and ended members', async () => {
    db.deepWorkPod.findMany.mockResolvedValue([
      {
        id: 'p1',
        slotKey: 'tue-19',
        scheduledStart: START,
        livekitRoom: 'dwp-p1',
        _count: { messages: 3 },
        sessions: [
          memberRow('u1', { plan: 'Send 5 applications' }),
          memberRow('u2', { startedAt: new Date(START.getTime() + 14 * 60_000) }),
          memberRow('u3', { podRemovedAt: NOW }),
        ],
      },
    ]);
    listParticipants.mockResolvedValue([
      participant('u1', [{ sid: 'TR_s', source: TrackSource.SCREEN_SHARE }]),
      participant('instructor-i1', []),
    ]);
    const [pod] = await listLivePods(NOW);
    expect(listParticipants).toHaveBeenCalledWith('dwp-p1');
    expect(pod).toMatchObject({ id: 'p1', practice: false, observers: 1, messageCount: 3 });
    expect(pod.members.map((m) => [m.userId, m.active, m.removed, m.connected, m.sharing, m.micOn, m.lateMinutes])).toEqual([
      ['u1', true, false, true, true, false, null],
      ['u2', true, false, false, false, false, 14],
      ['u3', false, true, false, false, false, null],
    ]);
    expect(pod.members.map((m) => m.plan)).toEqual(['Send 5 applications', null, null]);
  });

  it("shows unknown live state when LiveKit can't be reached", async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    db.deepWorkPod.findMany.mockResolvedValue([
      { id: 'p1', slotKey: 'tue-19', scheduledStart: START, livekitRoom: 'dwp-p1', _count: { messages: 0 }, sessions: [memberRow('u1')] },
    ]);
    listParticipants.mockRejectedValue(new Error('timeout'));
    const [pod] = await listLivePods(NOW);
    expect(pod.members[0]).toMatchObject({ connected: null, sharing: null, micOn: null });
  });
});

describe('listRecentReports', () => {
  it('names the people and quotes the reported message', async () => {
    db.deepWorkReport.findMany.mockResolvedValue([
      { id: 'r1', podId: 'p1', reporterUserId: 'u1', reportedUserId: 'u2', messageId: 'm1', reason: 'Rude', createdAt: NOW, slackSentAt: NOW },
    ]);
    db.user.findMany.mockResolvedValue([
      { id: 'u1', name: 'Sam Lee' },
      { id: 'u2', name: 'Maya Chen' },
    ]);
    db.deepWorkPodMessage.findMany.mockResolvedValue([{ id: 'm1', content: 'rude thing' }]);
    expect(await listRecentReports()).toEqual([
      {
        id: 'r1',
        createdAt: NOW.toISOString(),
        podId: 'p1',
        reporterName: 'Sam Lee',
        reportedName: 'Maya Chen',
        messageText: 'rude thing',
        reason: 'Rude',
        slackSent: true,
      },
    ]);
  });
});

describe('podLog', () => {
  it('keeps the text of removed messages for instructors', async () => {
    db.deepWorkPod.findUnique.mockResolvedValue({
      id: 'p1',
      slotKey: 'tue-19',
      scheduledStart: START,
      sessions: [
        { userId: 'u1', podRemovedAt: null, user: { name: 'Sam Lee' } },
        { userId: 'u2', podRemovedAt: NOW, user: { name: 'Maya Chen' } },
      ],
      messages: [
        { id: 'm1', userId: 'u2', authorName: null, content: 'rude thing', createdAt: NOW, deletedAt: NOW, deletedBy: 'teacher' },
        { id: 'm2', userId: 'instructor-i1', authorName: 'Instructor (Utsab)', content: 'Hi', createdAt: NOW, deletedAt: null, deletedBy: null },
      ],
    });
    const log = await podLog('p1');
    expect(log?.members).toEqual([
      { userId: 'u1', name: 'Sam Lee', removed: false },
      { userId: 'u2', name: 'Maya Chen', removed: true },
    ]);
    expect(log?.messages[0]).toMatchObject({ authorName: 'Maya Chen', content: 'rude thing', removed: true, removedBy: 'teacher' });
    expect(log?.messages[1]).toMatchObject({ authorName: 'Instructor (Utsab)', removed: false });
  });

  it('is null for an unknown pod', async () => {
    db.deepWorkPod.findUnique.mockResolvedValue(null);
    expect(await podLog('nope')).toBeNull();
  });
});

describe('muteMember', () => {
  beforeEach(() => {
    db.deepWorkPod.findUnique.mockResolvedValue({ livekitRoom: 'dwp-p1' });
  });

  it("mutes the student's mic track", async () => {
    listParticipants.mockResolvedValue([participant('u1', [{ sid: 'TR_m', source: TrackSource.MICROPHONE }])]);
    expect(await muteMember('p1', 'u1')).toBe('muted');
    expect(mutePublishedTrack).toHaveBeenCalledWith('dwp-p1', 'u1', 'TR_m', true);
  });

  it('says when their mic is already off or they are not connected', async () => {
    listParticipants.mockResolvedValue([participant('u1', [])]);
    expect(await muteMember('p1', 'u1')).toBe('mic_off');
    expect(await muteMember('p1', 'u2')).toBe('not_connected');
    expect(mutePublishedTrack).not.toHaveBeenCalled();
  });
});

describe('removeMember', () => {
  it('marks the session removed and drops them from the LiveKit room', async () => {
    db.deepWorkSession.findFirst.mockResolvedValue({ id: 's1', podRemovedAt: null, pod: { livekitRoom: 'dwp-p1' } });
    expect(await removeMember('p1', 'u1', 'teacher')).toBe(true);
    expect(db.deepWorkSession.update).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { podRemovedAt: expect.any(Date), podRemovedBy: 'teacher' },
    });
    expect(removeParticipant).toHaveBeenCalledWith('dwp-p1', 'u1');
  });

  it("still works when they aren't connected, and refuses someone outside the pod", async () => {
    db.deepWorkSession.findFirst.mockResolvedValueOnce({ id: 's1', podRemovedAt: null, pod: { livekitRoom: 'dwp-p1' } });
    removeParticipant.mockRejectedValueOnce(new Error('not found') as never);
    expect(await removeMember('p1', 'u1', 'teacher')).toBe(true);
    db.deepWorkSession.findFirst.mockResolvedValueOnce(null);
    expect(await removeMember('p1', 'stranger', 'teacher')).toBe(false);
  });
});
