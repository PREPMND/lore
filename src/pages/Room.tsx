import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Prec } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next';
import * as Y from 'yjs';
import { api, useApi, useSession } from '../lib';
import { Call, type Member } from '../rooms/call';
import { CodeEditor } from '../components/CodeEditor';
import { Reading } from '../components/Reading';
import { Split } from '../components/Split';
import { Select } from '../components/Select';
import { PixelIcon } from '../components/Icons';
import { Avatar } from '../themes/avatars';
import { ErrorBox, Loading } from '../components/ui';
import { LANGS, type Lang } from '../stubs';

interface Phase { half: number; phase: 'waiting' | 'intro' | 'solve' | 'wrap' | 'feedback'; ends_at: number | null; swap_at?: number; end_at?: number }
interface Problem { question_id: number; title: string; difficulty: string; scenario: string; statement: string; io_desc: string; examples: any[]; constraints: string }
interface RoomView { id: number; kind: 'study' | 'mock'; title: string; status: string; host_id: number; now: number; phase: Phase | null; interviewer_id: number | null; you_lead: boolean; problem: Problem | null; members: Member[]; feedback_done: boolean }
interface Kit { title: string; source_url: string | null; difficulty: string; topic: string | null; hints: string[]; approach: string; time_c: string; space_c: string; followups: string[]; rubric: [string, string][] }

const PHASE: Record<string, string> = { waiting: 'Waiting for your partner', intro: 'Intro and questions', solve: 'Solve', wrap: 'Wrap-up and follow-ups', feedback: 'Feedback' };
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.floor(s)) % 60).padStart(2, '0')}`;

/** A live room: voice for everyone in it, one shared editor, the problem beside it, and for mocks a timer, a private kit and feedback. */
export default function Room() {
  const { id } = useParams();
  const { user } = useSession();
  const rid = Number(id);
  const first = useApi<RoomView>(`/rooms/${rid}`);
  const [joined, setJoined] = useState(false);
  if (first.loading && !first.data) return <Loading label="Opening the room…" />;
  if (first.error || !first.data || !user) return <ErrorBox msg={first.error || 'Room not found.'} />;
  if (!joined) return <Lobby room={first.data} onJoin={() => setJoined(true)} verified={!!user.email_verified} />;
  return <Live rid={rid} me={{ id: user.id, name: user.name || 'You' }} />;
}

function Lobby({ room, onJoin, verified }: { room: RoomView; onJoin: () => void; verified: boolean }) {
  const live = room.members.filter((m) => m.live);
  return (
    <div className="fade-in mx-auto max-w-xl space-y-4 pt-6">
      <Link to="/rooms" className="text-sm text-muted hover:text-text">← All rooms</Link>
      <section className="card p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold">{room.kind === 'mock' ? 'Mock interview' : 'Study room'}</p>
        <h1 className="h-display mt-1 text-3xl">{room.title}</h1>
        {room.problem && room.kind === 'study' && <p className="mt-2 text-muted">Problem: {room.problem.title}</p>}
        <p className="mt-4 text-sm text-muted">{live.length ? `In the room: ${live.map((m) => m.name).join(', ')}` : 'No one is here yet.'}</p>
        <ul className="mt-4 space-y-1.5 text-sm text-muted">
          <li>• Voice only. Your microphone connects straight to the others, nothing is recorded.</li>
          <li>• Everyone edits the same code. Your camera is never used.</li>
          <li>• Be kind. Leave any time.</li>
        </ul>
        {room.status === 'ended' ? <p className="mt-5 font-semibold">This room has ended.</p>
          : verified ? <button type="button" className="btn-primary mt-5" onClick={onJoin}><PixelIcon name="chat" size={14} />Join with microphone</button>
            : <p className="mt-5 text-sm">Confirm your email to join calls. <Link to="/settings" className="underline">Settings</Link></p>}
      </section>
    </div>
  );
}

function Live({ rid, me }: { rid: number; me: { id: number; name: string } }) {
  const nav = useNavigate();
  const { toast } = useSession();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [call, setCall] = useState<Call | null>(null);
  const [lang, setLang] = useState<Lang>('Python');
  const [tab, setTab] = useState<'problem' | 'code' | 'people'>('code');
  const [skew, setSkew] = useState(0);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const c = new Call(rid, me, bump);
    setCall(c);
    c.start().catch((e) => toast((e as Error).message, 'err'));
    return () => { c.leave(); };
  }, [rid, me.id]);
  useEffect(() => { const t = setInterval(tick, 1000); return () => clearInterval(t); }, []);
  const room: RoomView | null = call?.room || null;
  useEffect(() => { if (room) setSkew(room.now - Date.now() / 1000); }, [room?.now]);
  if (call?.joinError) return (
    <div className="fade-in mx-auto max-w-xl pt-6">
      <section className="card p-6">
        <h1 className="h-display text-2xl">Couldn't join</h1>
        <p className="mt-2 text-muted">{call.joinError}</p>
        <Link to="/rooms" className="btn-primary mt-5 inline-flex">Back to rooms</Link>
      </section>
    </div>
  );
  if (!call || !room) return <Loading label={call?.error || 'Connecting…'} />;
  const now = Date.now() / 1000 + skew;
  const ph = room.phase;
  const half = ph?.half && ph.half <= 2 ? ph.half : 1;
  const leave = async () => { await call.leave(room.kind === 'study' && room.host_id === me.id && room.members.filter((m) => m.live).length <= 1); nav('/rooms'); };
  const showFeedback = room.kind === 'mock' && ph?.phase === 'feedback';
  const left = room.you_lead && room.kind === 'mock' ? <KitPanel rid={rid} half={half} problem={room.problem} /> : <ProblemPanel problem={room.problem} kind={room.kind} />;
  const editor = <SharedEditor key={`${rid}-${half}`} call={call} field={`code-${half}`} lang={lang} />;
  return (
    <div className="room fade-in">
      <header className="room-bar card">
        <div className="min-w-0">
          <p className="truncate font-semibold">{room.title}</p>
          {ph && <p className="text-xs text-muted">{room.kind === 'mock' && ph.half <= 2 && ph.half > 0 ? `Half ${ph.half} of 2 · ` : ''}{PHASE[ph.phase]}{ph.ends_at ? ` · ${clock(ph.ends_at - now)}` : ''}</p>}
        </div>
        <ul className="room-people" aria-label="People in the room">
          {room.members.filter((m) => m.live || m.id === me.id).map((m) => {
            const st = m.id === me.id ? null : call.peerState(m.id);
            return (
              <li key={m.id} className={`room-person ${st === 'failed' ? 'is-bad' : st === 'connecting' ? 'is-wait' : ''}`} title={`${m.name}${m.id === room.interviewer_id ? ' · interviewing' : ''}${st ? ` · ${st}` : ''}`}>
                <Avatar id={m.avatar} name={m.name} size={30} />
                {m.id === room.interviewer_id && <span className="room-badge" aria-label="Interviewer"><PixelIcon name="quill" size={9} /></span>}
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-2">
          <Select className="input !w-auto !py-1.5 text-sm max-sm:hidden" aria-label="Language colouring" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{LANGS.map((l) => <option key={l}>{l}</option>)}</Select>
          {room.kind === 'mock' && room.you_lead && ph?.half === 1 && <button type="button" className="btn-ghost !min-h-9 !py-1 text-sm" onClick={() => { if (confirm('Swap roles now? Your partner becomes the interviewer and gets a new problem.')) api(`/rooms/${rid}/swap`, { method: 'POST' }).catch((e) => toast((e as Error).message, 'err')); }}>Swap now</button>}
          <button type="button" className={`btn-ghost !min-h-9 !py-1 text-sm ${call.muted ? 'room-muted' : ''}`} aria-pressed={call.muted} onClick={() => call.setMuted(!call.muted)} disabled={!call.stream}>{call.muted ? 'Unmute' : 'Mute'}</button>
          <button type="button" className="btn-primary !min-h-9 !py-1 text-sm" onClick={leave}>Leave</button>
        </div>
      </header>
      {call.error && <p className="room-note">{call.error}</p>}
      {[...call.peers.values()].some((p) => p.state === 'failed') && <p className="room-note">Couldn't connect to someone. {call.relayMessage || 'Their network may block calls.'}</p>}
      {room.kind === 'mock' && ph?.phase === 'waiting' && <Waiting rid={rid} />}
      {showFeedback ? <Feedback rid={rid} done={room.feedback_done} /> : (
        <>
          <div className="room-tabs" role="tablist">
            {(['problem', 'code', 'people'] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={`ct-tab ${tab === t ? 'is-on' : ''}`} onClick={() => setTab(t)}>{t === 'problem' ? (room.you_lead && room.kind === 'mock' ? 'Kit' : 'Problem') : t === 'code' ? 'Code' : 'People'}</button>)}
          </div>
          <div className="room-desk max-md:hidden">
            <Split dir="x" storageKey="dsa-split-room" initial={0.42} label="Resize problem and code" first={<div className="room-pane">{left}</div>} second={<div className="room-pane is-code">{editor}</div>} />
          </div>
          <div className="room-phone md:hidden">
            <div hidden={tab !== 'problem'} className="room-pane">{left}</div>
            <div hidden={tab !== 'code'} className="room-pane is-code">{editor}</div>
            <div hidden={tab !== 'people'} className="room-pane"><People members={room.members} call={call} me={me.id} /></div>
          </div>
        </>
      )}
      {room.kind === 'mock' && ph && ph.half > 0 && ph.half <= 2 && <button type="button" className="room-finish text-xs text-muted underline" onClick={() => { if (confirm('End the mock for both of you and go to feedback?')) api(`/rooms/${rid}/finish`, { method: 'POST' }).catch((e) => toast((e as Error).message, 'err')); }}>End early and give feedback</button>}
    </div>
  );
}

function People({ members, call, me }: { members: Member[]; call: Call; me: number }) {
  return (
    <ul className="space-y-2 p-4">
      {members.map((m) => (
        <li key={m.id} className="flex items-center gap-3">
          <Avatar id={m.avatar} name={m.name} size={34} />
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.name}{m.id === me ? ' (you)' : ''}</span><span className="text-xs text-muted">{m.id === me ? (call.muted ? 'muted' : 'talking allowed') : !m.live ? 'away' : call.peerState(m.id) || 'joining'}{m.reliability != null ? ` · reliability ${m.reliability}%` : ''}</span></span>
        </li>
      ))}
    </ul>
  );
}

function SharedEditor({ call, field, lang }: { call: Call; field: string; lang: Lang }) {
  const ytext = call.doc.getText(field);
  const ext = useMemo(() => {
    const undo = new Y.UndoManager(ytext);
    return [yCollab(ytext, call.awareness, { undoManager: undo }), Prec.high(keymap.of(yUndoManagerKeymap))];
  }, [ytext]);
  const [font, setFont] = useState(15);
  return (
    <div className="room-editor">
      <div className="ed-toolbar">
        <span className="text-xs text-muted">Shared editor · everyone types here</span>
        <span className="ml-auto flex gap-1"><button type="button" className="btn-ghost !min-h-8 !px-2 !py-0 text-xs" onClick={() => setFont(Math.max(11, font - 1))}>A−</button><button type="button" className="btn-ghost !min-h-8 !px-2 !py-0 text-xs" onClick={() => setFont(Math.min(22, font + 1))}>A+</button></span>
      </div>
      <CodeEditor value={ytext.toString()} lang={lang} onChange={() => {}} fontSize={font} extensions={ext} label="Shared code editor" className="room-cm" />
    </div>
  );
}

function ProblemPanel({ problem, kind }: { problem: Problem | null; kind: string }) {
  if (!problem) return <div className="p-5"><h2 className="h-display text-xl">Open discussion</h2><p className="mt-2 text-sm text-muted">No problem picked. Talk through anything, paste a problem into the editor, or open one from the Quest log and share the link.</p></div>;
  return (
    <div className="p-5">
      <p className="text-xs text-muted">{problem.difficulty}{kind === 'mock' ? ' · your interviewer has the details' : ''}</p>
      <h2 className="h-display mt-1 text-xl">{problem.title}</h2>
      <div className="paper mt-3 p-4"><Reading doc={{ scenario: problem.scenario, statement: problem.statement, io_desc: problem.io_desc, examples: problem.examples, constraints: problem.constraints, hints: [] }} /></div>
    </div>
  );
}

function KitPanel({ rid, half, problem }: { rid: number; half: number; problem: Problem | null }) {
  const { data } = useApi<Kit>(`/rooms/${rid}/kit`, [half]);
  const [show, setShow] = useState<'kit' | 'problem'>('kit');
  return (
    <div className="p-5">
      <div className="mb-3 flex gap-1.5">{(['kit', 'problem'] as const).map((k) => <button key={k} type="button" className={`qb-chip ${show === k ? 'is-on' : ''}`} onClick={() => setShow(k)}>{k === 'kit' ? 'Interviewer kit' : 'What they see'}</button>)}</div>
      {show === 'problem' ? <ProblemPanel problem={problem} kind="study" /> : !data ? <p className="text-sm text-muted">Loading the kit…</p> : (
        <div className="space-y-4 text-sm">
          <p className="room-private"><PixelIcon name="lock" size={11} /> Only you see this. Don't read it out.</p>
          <div><p className="text-xs text-muted">Behind the scenario</p><p className="h-display text-lg">{data.title}</p><p className="text-muted">{data.difficulty}{data.topic ? ` · ${data.topic}` : ''}{data.time_c ? ` · target ${data.time_c} time` : ''}{data.space_c ? `, ${data.space_c} space` : ''}</p>{data.source_url && <a href={data.source_url} target="_blank" rel="noreferrer" className="text-accent underline">Original problem</a>}</div>
          {data.approach && <div><p className="font-semibold">Approach</p><p className="whitespace-pre-wrap text-muted">{data.approach}</p></div>}
          {!!data.hints.length && <div><p className="font-semibold">Hints, one at a time</p><ol className="ml-4 list-decimal space-y-1 text-muted">{data.hints.map((h, i) => <li key={i}>{h}</li>)}</ol></div>}
          <div><p className="font-semibold">Follow-ups</p><ul className="ml-4 list-disc space-y-1 text-muted">{data.followups.map((f) => <li key={f}>{f}</li>)}</ul></div>
          <div><p className="font-semibold">What to watch</p><ul className="space-y-1 text-muted">{data.rubric.map(([a, b]) => <li key={a}><b className="text-text">{a}:</b> {b}</li>)}</ul></div>
          <p className="text-xs text-muted">Timeline: 5 min intro and questions, 30 min solving, 5 min wrap-up. Then you swap.</p>
        </div>
      )}
    </div>
  );
}

function Waiting({ rid }: { rid: number }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  return (
    <p className="room-note">Your partner hasn't joined yet.{' '}
      <button type="button" className="underline" disabled={busy} onClick={async () => {
        setBusy(true);
        try { await api(`/rooms/${rid}/standby`, { method: 'POST' }); toast('Found someone on standby. They are on their way.'); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
      }}>Call someone from standby</button> (after 5 minutes)
    </p>
  );
}

function Feedback({ rid, done }: { rid: number; done: boolean }) {
  const { toast } = useSession();
  const [f, setF] = useState({ solving: 0, talking: 0, code: 0, note: '' });
  const [sent, setSent] = useState(done);
  const ref = useRef(false);
  if (sent) return <section className="card mx-auto mt-4 max-w-xl p-6 text-center"><h2 className="h-display text-xl">Thanks!</h2><p className="mt-2 text-muted">Feedback you receive shows up on the Rooms page.</p><Link to="/rooms" className="btn-primary mt-4 inline-flex">Back to rooms</Link></section>;
  const row = (k: 'solving' | 'talking' | 'code', label: string) => (
    <div><p className="font-semibold">{label}</p><div className="mt-1 flex gap-1.5">{[1, 2, 3, 4].map((n) => <button key={n} type="button" className={`qb-chip ${f[k] === n ? 'is-on' : ''}`} aria-pressed={f[k] === n} onClick={() => setF({ ...f, [k]: n })}>{['Needs work', 'Okay', 'Good', 'Strong'][n - 1]}</button>)}</div></div>
  );
  return (
    <section className="card mx-auto mt-4 max-w-xl space-y-4 p-6">
      <h2 className="h-display text-xl">How did your partner do?</h2>
      {row('solving', 'Problem solving')}{row('talking', 'Communication')}{row('code', 'Code')}
      <textarea className="input min-h-24 w-full" maxLength={800} placeholder="One thing they did well, one thing to try next time" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <button type="button" className="btn-primary" disabled={!f.solving || !f.talking || !f.code} onClick={async () => {
        if (ref.current) return; ref.current = true;
        try { await api(`/rooms/${rid}/feedback`, { method: 'POST', body: f }); setSent(true); } catch (e) { toast((e as Error).message, 'err'); ref.current = false; }
      }}>Send feedback</button>
    </section>
  );
}
