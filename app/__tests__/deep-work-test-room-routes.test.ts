jest.mock('@/app/lib/instructor-auth', () => ({ getInstructorSession: jest.fn() }));
jest.mock('@/app/lib/deep-work/rooms', () => ({
  listInstructorTestRoom: jest.fn(() => Promise.resolve({ reachable: true, participants: [] })),
}));

import { GET, POST } from '@/app/api/instructor/deep-work/test-room/route';
import { getInstructorSession } from '@/app/lib/instructor-auth';
import { listInstructorTestRoom } from '@/app/lib/deep-work/rooms';
import { instructorTestIdentity, isInstructorTestIdentity } from '@/app/lib/deep-work/instructor-test';

const ADMIN: { id: string; username: string; role: string; displayName: string | null } = {
  id: 'i1',
  username: 'teacher',
  role: 'ADMIN',
  displayName: 'Utsab',
};
const VIEWER = { id: 'i2', username: 'viewer', role: 'READ_ONLY', displayName: null };
const ENV = { ...process.env };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function jwtDecode(token: string): any {
  const payload = token.split('.')[1];
  return JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
}

beforeEach(() => {
  jest.clearAllMocks();
  process.env = { ...ENV, LIVEKIT_URL: 'wss://x.livekit.cloud', LIVEKIT_API_KEY: 'k', LIVEKIT_API_SECRET: 's' };
  (getInstructorSession as jest.Mock).mockResolvedValue(ADMIN);
});

afterAll(() => {
  process.env = ENV;
});

describe('instructor test identity', () => {
  it('prefixes a unique join so two tabs do not collide', () => {
    expect(instructorTestIdentity('i1', 'abc')).toBe('itest-i1-abc');
    expect(isInstructorTestIdentity('itest-i1-abc')).toBe(true);
    expect(isInstructorTestIdentity('instructor-i1')).toBe(false);
  });
});

describe('POST /api/instructor/deep-work/test-room', () => {
  it('gives a token that can share a screen and use a mic, with a unique identity', async () => {
    const first = await POST();
    const second = await POST();
    const a = await first.json();
    const b = await second.json();
    expect(a.room).toBe('dwi-test');
    expect(a.url).toBe('wss://x.livekit.cloud');
    const claims = jwtDecode(a.token);
    expect(claims.sub.startsWith('itest-i1-')).toBe(true);
    expect(claims.sub).not.toBe(jwtDecode(b.token).sub);
    expect(claims.name).toBe('Instructor (Utsab)');
    expect(claims.video).toMatchObject({
      room: 'dwi-test',
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: ['screen_share', 'microphone'],
    });
  });

  it('lets read-only instructors join too', async () => {
    (getInstructorSession as jest.Mock).mockResolvedValue(VIEWER);
    const res = await POST();
    expect(res.status).toBe(200);
    expect(jwtDecode((await res.json()).token).name).toBe('Instructor');
  });

  it('needs an instructor and LiveKit', async () => {
    (getInstructorSession as jest.Mock).mockResolvedValue(null);
    expect((await POST()).status).toBe(401);
    (getInstructorSession as jest.Mock).mockResolvedValue(ADMIN);
    delete process.env.LIVEKIT_URL;
    expect((await POST()).status).toBe(503);
  });
});

describe('GET /api/instructor/deep-work/test-room', () => {
  it('returns who is in the test room', async () => {
    (listInstructorTestRoom as jest.Mock).mockResolvedValue({
      reachable: true,
      participants: [{ identity: 'itest-i1-a', name: 'Instructor (Utsab)', sharing: true, micOn: false }],
    });
    const res = await GET();
    expect(await res.json()).toEqual({
      room: 'dwi-test',
      reachable: true,
      participants: [{ identity: 'itest-i1-a', name: 'Instructor (Utsab)', sharing: true, micOn: false }],
    });
  });

  it('needs an instructor and LiveKit', async () => {
    (getInstructorSession as jest.Mock).mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    (getInstructorSession as jest.Mock).mockResolvedValue(ADMIN);
    delete process.env.LIVEKIT_URL;
    expect((await GET()).status).toBe(503);
    expect(listInstructorTestRoom).not.toHaveBeenCalled();
  });
});
