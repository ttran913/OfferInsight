import { NextResponse } from 'next/server';
import { getInstructorSession } from '@/app/lib/instructor-auth';
import { instructorDisplayName } from '@/app/lib/deep-work/pod-chat-shared';
import { createInstructorTestToken, INSTRUCTOR_TEST_ROOM, livekitConfig } from '@/app/lib/deep-work/livekit';
import { listInstructorTestRoom } from '@/app/lib/deep-work/rooms';

/**
 * Who is in the instructor test room right now. Any instructor, including read-only ones,
 * can look. Students never get a token for this room.
 */
export async function GET() {
  try {
    const instructor = await getInstructorSession();
    if (!instructor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const config = livekitConfig();
    if (!config) return NextResponse.json({ error: 'LiveKit is not set up.' }, { status: 503 });
    const occupancy = await listInstructorTestRoom();
    return NextResponse.json({ room: INSTRUCTOR_TEST_ROOM, ...occupancy });
  } catch (error) {
    console.error('Error loading instructor test room:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * Join the instructor test room: a LiveKit token that can share a screen and turn on a
 * mic. Each join gets a unique identity so one instructor can open two tabs. Any
 * instructor, including read-only ones, can join.
 */
export async function POST() {
  try {
    const instructor = await getInstructorSession();
    if (!instructor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const config = livekitConfig();
    if (!config) return NextResponse.json({ error: 'LiveKit is not set up.' }, { status: 503 });
    const name = instructorDisplayName(instructor.displayName);
    const token = await createInstructorTestToken(config, { instructorId: instructor.id, name });
    return NextResponse.json({ token, url: config.url, room: INSTRUCTOR_TEST_ROOM });
  } catch (error) {
    console.error('Error creating instructor test-room token:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
