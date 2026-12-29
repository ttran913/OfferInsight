"use client"

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, LogOut, Maximize2, Mic, MicOff, MonitorUp, MonitorX } from 'lucide-react';
import {
  createLocalAudioTrack,
  createLocalScreenTracks,
  Room,
  RoomEvent,
  ScreenSharePresets,
  Track,
  TrackEvent,
  type LocalAudioTrack,
  type LocalVideoTrack,
  type RemoteTrack,
  type RemoteVideoTrack,
} from 'livekit-client';
import { EnlargedScreen, RemoteScreen } from '@/components/deep-work-partner';
import { isVideoSourceStartError, screenCaptureResolution, shareErrorMessage } from '@/app/lib/deep-work/screen-capture';

/** Publish the screen into a room, with a small 3 fps layer for the watching tab's tile. */
async function publishScreen(room: Room, track: LocalVideoTrack) {
  if (room.localParticipant.getTrackPublication(Track.Source.ScreenShare)) return;
  await room.localParticipant.publishTrack(track, {
    source: Track.Source.ScreenShare,
    simulcast: true,
    screenShareSimulcastLayers: [ScreenSharePresets.h360fps3],
  });
}

type Person = { identity: string; name: string; screen: RemoteVideoTrack | null; micOn: boolean; speaking: boolean };

/**
 * Join the instructor test room: share a screen with the same capture path as students,
 * and watch other tabs' screens. Open a second tab to confirm LiveKit delivered the video.
 */
export default function InstructorTestRoom({ onClose }: { onClose: () => void }) {
  const roomRef = useRef<Room | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenTrackRef = useRef<LocalVideoTrack | null>(null);
  const shareStartFailedRef = useRef(false);
  const micRef = useRef<LocalAudioTrack | null>(null);
  const audioEls = useRef<Set<HTMLMediaElement>>(new Set());
  const [status, setStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [sharing, setSharing] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [enlarged, setEnlarged] = useState<string | null>(null);

  const refresh = useCallback((room: Room) => {
    const list: Person[] = [];
    room.remoteParticipants.forEach((p) => {
      const pub = p.getTrackPublication(Track.Source.ScreenShare);
      list.push({
        identity: p.identity,
        name: p.name || 'Instructor',
        screen: pub?.isSubscribed && pub.videoTrack ? (pub.videoTrack as RemoteVideoTrack) : null,
        micOn: p.isMicrophoneEnabled,
        speaking: p.isSpeaking,
      });
    });
    setPeople(list);
  }, []);

  const stopSharing = useCallback(async () => {
    const track = screenTrackRef.current;
    screenTrackRef.current = null;
    setSharing(false);
    if (videoRef.current) videoRef.current.srcObject = null;
    if (!track) return;
    const room = roomRef.current;
    if (room) await room.localParticipant.unpublishTrack(track, true).catch(() => {});
    track.stop();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    const update = () => refresh(room);
    room
      .on(RoomEvent.ParticipantConnected, update)
      .on(RoomEvent.ParticipantDisconnected, update)
      .on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.style.display = 'none';
          document.body.appendChild(el);
          audioEls.current.add(el);
        }
        update();
      })
      .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        track.detach().forEach((el) => {
          el.remove();
          audioEls.current.delete(el);
        });
        update();
      })
      .on(RoomEvent.TrackPublished, update)
      .on(RoomEvent.TrackUnpublished, update)
      .on(RoomEvent.TrackMuted, update)
      .on(RoomEvent.TrackUnmuted, update)
      .on(RoomEvent.ActiveSpeakersChanged, update)
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room.canPlaybackAudio));

    (async () => {
      try {
        const res = await fetch('/api/instructor/deep-work/test-room', { method: 'POST' });
        const body = (await res.json().catch(() => ({}))) as { token?: string; url?: string; error?: string };
        if (!res.ok || !body.token || !body.url) throw new Error(body.error || 'Could not join the test room.');
        if (cancelled) return;
        await room.connect(body.url, body.token);
        if (cancelled) return;
        setStatus('connected');
        setAudioBlocked(!room.canPlaybackAudio);
        update();
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Could not join the test room.');
      }
    })();

    return () => {
      cancelled = true;
      roomRef.current = null;
      const track = screenTrackRef.current;
      screenTrackRef.current = null;
      if (track) {
        void room.localParticipant.unpublishTrack(track, true).catch(() => {});
        track.stop();
      }
      micRef.current?.stop();
      micRef.current = null;
      audioEls.current.forEach((el) => el.remove());
      audioEls.current.clear();
      void room.disconnect(true);
    };
  }, [refresh]);

  async function startSharing() {
    setShareBusy(true);
    setShareError(null);
    let track: LocalVideoTrack | undefined;
    try {
      const tracks = await createLocalScreenTracks({
        audio: false,
        resolution: screenCaptureResolution(shareStartFailedRef.current),
      });
      track = tracks.find((t): t is LocalVideoTrack => t.kind === Track.Kind.Video);
      tracks.filter((t) => t !== track).forEach((t) => t.stop());
      if (!track) throw new Error('Screen sharing was cancelled.');
      shareStartFailedRef.current = false;
      const screen = track;
      screen.on(TrackEvent.Ended, () => {
        if (screenTrackRef.current === screen) void stopSharing();
      });
      if (videoRef.current) screen.attach(videoRef.current);
      screenTrackRef.current = screen;
      setSharing(true);
      const room = roomRef.current;
      if (room) await publishScreen(room, screen);
    } catch (err) {
      if (track && screenTrackRef.current !== track) track.stop();
      if (isVideoSourceStartError(err)) {
        shareStartFailedRef.current = true;
        console.error('Screen capture failed to start', err);
      }
      setShareError(shareErrorMessage(err));
      setSharing(false);
    } finally {
      setShareBusy(false);
    }
  }

  async function toggleMic() {
    const room = roomRef.current;
    if (!room || micBusy) return;
    setMicBusy(true);
    try {
      if (micRef.current) {
        const track = micRef.current;
        micRef.current = null;
        await room.localParticipant.unpublishTrack(track, true).catch(() => {});
        track.stop();
        setMicOn(false);
      } else {
        const track = await createLocalAudioTrack({ echoCancellation: true, noiseSuppression: true });
        await room.localParticipant.publishTrack(track, { source: Track.Source.Microphone });
        micRef.current = track;
        setMicOn(true);
      }
    } catch {
      setError('Could not turn on your mic. Check that the browser is allowed to use it.');
    } finally {
      setMicBusy(false);
    }
  }

  const enlargedPerson = people.find((p) => p.identity === enlarged);
  const pill = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border';

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 flex items-stretch justify-center p-2 sm:p-6">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl flex flex-col overflow-hidden" role="dialog" aria-label="Instructor test room">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3">
          <div>
            <h3 className="font-semibold text-gray-900">Instructor test room</h3>
            <p className="text-sm text-gray-500">
              Share in this tab, then open this page in a second tab and join again to watch the share arrive.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {status === 'connected' && (
              <>
                {sharing ? (
                  <button type="button" onClick={() => void stopSharing()} className={`${pill} border-gray-300 hover:bg-gray-100`}>
                    <MonitorX className="w-4 h-4" /> Stop sharing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startSharing()}
                    disabled={shareBusy}
                    className={`${pill} border-electric-blue bg-electric-blue text-white hover:opacity-90 disabled:opacity-50`}
                  >
                    {shareBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MonitorUp className="w-4 h-4" />}
                    Share screen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  disabled={micBusy}
                  className={`${pill} ${
                    micOn ? 'border-green-300 bg-green-50 text-green-800' : 'border-gray-300 hover:bg-gray-100'
                  } disabled:opacity-50`}
                >
                  {micBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  {micOn ? 'Mic on' : 'Turn on mic'}
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className={`${pill} border-gray-300 hover:bg-gray-100`}>
              <LogOut className="w-4 h-4" /> Leave
            </button>
          </div>
        </div>
        {audioBlocked && (
          <button
            type="button"
            onClick={() => void roomRef.current?.startAudio().then(() => setAudioBlocked(false))}
            className="mx-4 mt-3 rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-sm text-amber-900 text-left"
          >
            Your browser paused the other tab&apos;s audio. Click here to hear it.
          </button>
        )}
        {error && <p className="mx-4 mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        {shareError && (
          <p className="mx-4 mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{shareError}</p>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {status === 'connecting' && (
            <p className="text-sm text-gray-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Joining the test room…
            </p>
          )}
          {status === 'connected' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-gray-200 rounded-lg p-2">
                <p className="mb-2 text-sm font-medium text-gray-900">Your screen</p>
                <div className="relative w-full aspect-video rounded bg-gray-900 overflow-hidden flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`w-full h-full object-contain ${sharing ? '' : 'hidden'}`}
                  />
                  {!sharing && (
                    <p className="px-4 text-center text-sm text-gray-300">
                      Share a screen or window. The other tab should show it as a remote tile.
                    </p>
                  )}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-gray-900">Other tabs in this room</p>
                {people.length === 0 ? (
                  <p className="text-sm text-gray-500 border border-gray-200 rounded-lg p-4">
                    No other tab is in the room yet. Open this page again, join, and share from one tab while the other watches.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {people.map((p) => (
                      <div key={p.identity} className="border border-gray-200 rounded-lg p-2">
                        <div className="flex items-center justify-between gap-2 mb-2 text-sm">
                          <span className="font-medium text-gray-900 truncate">{p.name}</span>
                          <span className="flex items-center gap-1.5 text-xs">
                            {p.micOn && <Mic className={`w-3.5 h-3.5 ${p.speaking ? 'text-green-600' : 'text-gray-400'}`} />}
                            {p.speaking && <span className="text-green-700">Talking</span>}
                          </span>
                        </div>
                        {p.screen ? (
                          <button
                            type="button"
                            onClick={() => setEnlarged(p.identity)}
                            className="relative block w-full group"
                            aria-label={`Enlarge ${p.name}'s screen`}
                          >
                            <RemoteScreen track={p.screen} className="w-full aspect-video rounded bg-black object-contain" />
                            <Maximize2 className="absolute top-2 right-2 w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
                          </button>
                        ) : (
                          <div className="w-full aspect-video rounded bg-gray-100 flex flex-col items-center justify-center gap-1 text-xs text-gray-500">
                            <MonitorUp className="w-5 h-5" /> Not sharing their screen
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {enlargedPerson && (
        <EnlargedScreen name={enlargedPerson.name} track={enlargedPerson.screen} onClose={() => setEnlarged(null)} />
      )}
    </div>
  );
}
