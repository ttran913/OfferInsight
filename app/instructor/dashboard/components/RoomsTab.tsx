"use client"

import { useCallback, useEffect, useState } from 'react';
import { Eye, Flag, Loader2, MessageSquare, Mic, MicOff, UserMinus, Video } from 'lucide-react';
import type {
  InstructorPodMember,
  InstructorPodView,
  InstructorReportView,
  InstructorTestRoomOccupancy,
} from '@/app/lib/deep-work/rooms';
import InstructorTestRoom from './InstructorTestRoom';
import ObserverRoom from './ObserverRoom';
import PodChatLog, { formatPacific } from './PodChatLog';

type RoomsResponse = {
  livekit: boolean;
  canModerate: boolean;
  pods: InstructorPodView[];
  reports: InstructorReportView[];
};

const REFRESH_MS = 15_000;

function Badge({ tone, children }: { tone: 'green' | 'red' | 'amber' | 'gray' | 'blue'; children: React.ReactNode }) {
  const tones = {
    green: 'bg-green-50 text-green-700 border-green-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    gray: 'bg-gray-50 text-gray-600 border-gray-200',
    blue: 'bg-blue-50 text-electric-blue border-blue-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

function MemberBadges({ member }: { member: InstructorPodMember }) {
  if (member.removed) return <Badge tone="gray">Removed from pod</Badge>;
  if (!member.active) return <Badge tone="gray">Session ended</Badge>;
  return (
    <>
      {member.connected === false && <Badge tone="red">Not connected</Badge>}
      {member.sharing === true && <Badge tone="green">Sharing</Badge>}
      {member.connected && member.sharing === false && <Badge tone="amber">Not sharing</Badge>}
      {member.micOn === true && (
        <Badge tone="blue">
          <Mic className="w-3 h-3" /> Mic on
        </Badge>
      )}
      {member.lateMinutes !== null && <Badge tone="amber">Late ({member.lateMinutes} min)</Badge>}
    </>
  );
}

/** The instructor Rooms tab: live pods to watch, and student reports. */
export default function RoomsTab() {
  const [data, setData] = useState<RoomsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [watching, setWatching] = useState<string | null>(null);
  const [logPod, setLogPod] = useState<string | null>(null);
  const [inTestRoom, setInTestRoom] = useState(false);
  const [testRoom, setTestRoom] = useState<InstructorTestRoomOccupancy | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/instructor/deep-work/rooms');
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || 'Failed to load rooms');
      const rooms = body as RoomsResponse;
      setData(rooms);
      setError(null);
      if (!rooms.livekit) {
        setTestRoom(null);
        return;
      }
      const testRes = await fetch('/api/instructor/deep-work/test-room');
      const testBody = await testRes.json().catch(() => null);
      if (testRes.ok && testBody) {
        setTestRoom({ reachable: Boolean(testBody.reachable), participants: testBody.participants ?? null });
      } else {
        setTestRoom({ reachable: false, participants: null });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rooms');
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function act(podId: string, member: InstructorPodMember, action: 'mute' | 'remove') {
    const key = `${podId}:${member.userId}:${action}`;
    setBusy(key);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/instructor/deep-work/pods/${encodeURIComponent(podId)}/members/${encodeURIComponent(member.userId)}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'That did not work.');
      setConfirmRemove(null);
      await load();
    } catch (err) {
      setActionError(`${member.name}: ${err instanceof Error ? err.message : 'That did not work.'}`);
    } finally {
      setBusy(null);
    }
  }

  if (error && !data) return <div className="text-sm text-red-700 py-4">{error}</div>;
  if (!data) return <div className="text-sm text-gray-500 py-4">Loading rooms…</div>;

  const button = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-300 hover:bg-gray-100 disabled:opacity-50';
  const small = 'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold border disabled:opacity-50';

  return (
    <div className="flex flex-col gap-8">
      <section>
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 className="text-xl font-semibold">Instructor test room</h2>
          <span className="text-xs text-gray-400">Refreshes every 15 seconds</span>
        </div>
        <div className="border border-gray-200 rounded-lg p-4 bg-white">
          <p className="text-sm text-gray-600 mb-3">
            Check video sharing on this server&apos;s LiveKit setup without starting a student session. Share a screen in
            one tab, then open this page in a second tab and join again to confirm the video arrives.
          </p>
          {testRoom?.reachable && testRoom.participants && testRoom.participants.length > 0 && (
            <ul className="mb-3 divide-y divide-gray-100">
              {testRoom.participants.map((p) => (
                <li key={p.identity} className="py-1.5 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-gray-900">{p.name}</span>
                  {p.sharing ? <Badge tone="green">Sharing</Badge> : <Badge tone="amber">Not sharing</Badge>}
                  {p.micOn && (
                    <Badge tone="blue">
                      <Mic className="w-3 h-3" /> Mic on
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
          {testRoom?.reachable && testRoom.participants && testRoom.participants.length === 0 && (
            <p className="mb-3 text-sm text-gray-500">Nobody is in the test room right now.</p>
          )}
          {data.livekit && testRoom && !testRoom.reachable && (
            <p className="mb-3 text-sm text-gray-500">Live state for the test room is unavailable right now.</p>
          )}
          {data.livekit ? (
            <button type="button" onClick={() => setInTestRoom(true)} className={button}>
              <Video className="w-4 h-4" /> Join test room
            </button>
          ) : (
            <p className="text-sm text-gray-500">LiveKit isn&apos;t set up, so the test room can&apos;t be joined.</p>
          )}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 className="text-xl font-semibold">Live pods</h2>
          <span className="text-xs text-gray-400">Refreshes every 15 seconds</span>
        </div>
        {!data.livekit && (
          <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            LiveKit isn&apos;t set up, so there are no pods and you can&apos;t drop in.
          </p>
        )}
        {actionError && (
          <p className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{actionError}</p>
        )}
        {data.pods.length === 0 ? (
          <p className="text-sm text-gray-500">No pods right now. Pods show up here while a Deep Work session is running.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.pods.map((pod) => (
              <div key={pod.id} className="border border-gray-200 rounded-lg p-4 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900">{pod.slotLabel}</h3>
                      {pod.practice && <Badge tone="gray">Practice</Badge>}
                    </div>
                    <p className="text-xs text-gray-500">
                      Started {formatPacific(pod.scheduledStart, true)}
                      {pod.observers > 0 && ` · ${pod.observers} instructor${pod.observers > 1 ? 's' : ''} watching`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setLogPod(pod.id)} className={button}>
                      <MessageSquare className="w-4 h-4" /> Chat ({pod.messageCount})
                    </button>
                    {data.livekit && (
                      <button type="button" onClick={() => setWatching(pod.id)} className={button}>
                        <Eye className="w-4 h-4" /> Drop in
                      </button>
                    )}
                  </div>
                </div>
                <ul className="divide-y divide-gray-100">
                  {pod.members.map((m) => {
                    const key = `${pod.id}:${m.userId}`;
                    return (
                      <li key={m.sessionId} className="py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-gray-900 mr-1">{m.name}</span>
                          <MemberBadges member={m} />
                        </div>
                        <p className="mt-1 text-sm whitespace-pre-wrap break-words">
                          <span className="text-gray-500">Plan: </span>
                          {m.plan ? <span className="text-gray-800">{m.plan}</span> : <span className="text-gray-400">Not written yet</span>}
                        </p>
                        {data.canModerate && m.active && (
                          <div className="mt-1.5 flex flex-wrap gap-2">
                            {m.micOn && (
                              <button
                                type="button"
                                onClick={() => void act(pod.id, m, 'mute')}
                                disabled={busy !== null}
                                className={`${small} border-gray-300 text-gray-700 hover:bg-gray-100`}
                              >
                                {busy === `${key}:mute` ? <Loader2 className="w-3 h-3 animate-spin" /> : <MicOff className="w-3 h-3" />}
                                Mute
                              </button>
                            )}
                            {confirmRemove === key ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void act(pod.id, m, 'remove')}
                                  disabled={busy !== null}
                                  className={`${small} border-red-300 bg-red-50 text-red-700 hover:bg-red-100`}
                                >
                                  {busy === `${key}:remove` && <Loader2 className="w-3 h-3 animate-spin" />}
                                  Yes, remove {m.name.split(' ')[0]} from the pod
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemove(null)}
                                  className={`${small} border-gray-300 text-gray-700 hover:bg-gray-100`}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemove(key)}
                                disabled={busy !== null}
                                className={`${small} border-gray-300 text-gray-700 hover:bg-gray-100`}
                                title="They finish the session on their own with the AI host"
                              >
                                <UserMinus className="w-3 h-3" /> Remove from pod
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-3">Reports</h2>
        {data.reports.length === 0 ? (
          <p className="text-sm text-gray-500">No reports from students.</p>
        ) : (
          <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg bg-white">
            {data.reports.map((r) => (
              <li key={r.id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-red-600" />
                    <span>
                      <span className="font-medium">{r.reporterName}</span> reported{' '}
                      <span className="font-medium">{r.reportedName}</span>
                    </span>
                    {!r.slackSent && <Badge tone="gray">No Slack alert</Badge>}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-gray-500">
                    {formatPacific(r.createdAt, true)}
                    <button type="button" onClick={() => setLogPod(r.podId)} className="font-semibold text-electric-blue">
                      Chat log
                    </button>
                  </span>
                </div>
                {r.messageText && <p className="mt-1 text-gray-700">Message: &quot;{r.messageText}&quot;</p>}
                {r.reason && <p className="mt-1 text-gray-700">Reason: {r.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {inTestRoom && (
        <InstructorTestRoom
          onClose={() => {
            setInTestRoom(false);
            void load();
          }}
        />
      )}
      {watching && (
        <ObserverRoom
          podId={watching}
          plans={Object.fromEntries((data?.pods.find((p) => p.id === watching)?.members ?? []).map((m) => [m.userId, m.plan]))}
          onClose={() => {
            setWatching(null);
            void load();
          }}
        />
      )}
      {logPod && <PodChatLog podId={logPod} onClose={() => setLogPod(null)} />}
    </div>
  );
}
