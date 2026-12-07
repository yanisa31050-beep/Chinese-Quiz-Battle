import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Pencil,
  Play,
  RotateCcw,
  SkipForward,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_TEAM_NAMES,
  TEAM_META,
  type RoomSnapshot,
  type TeamId,
} from '../shared/quizData';
import { playFeedbackTone, unlockAudio } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';
import { CountdownReadout } from './CountdownReadout';

interface TeacherStageViewProps {
  room: RoomSnapshot;
  clockOffsetMs: number;
  onStart: () => void;
  onReveal: () => void;
  onNext: () => void;
  onReset: () => void;
  onRenameTeam: (team: TeamId, name: string) => void;
}

export function TeacherStageView({
  room,
  clockOffsetMs,
  onStart,
  onReveal,
  onNext,
  onReset,
  onRenameTeam,
}: TeacherStageViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [muted, setMuted] = useState(false);
  const [editingBoardNames, setEditingBoardNames] = useState(false);
  const [draftNames, setDraftNames] = useState<Record<TeamId, string>>(
    () => room.teamNames || { ...DEFAULT_TEAM_NAMES }
  );
  const lastRoundToneRef = useRef<number>(-1);
  const prevStatusRef = useRef<string>(room.status);
  const prevPlayerCountRef = useRef<number>(room.players.length);

  useEffect(() => {
    if (room.status === 'lobby' && room.players.length > prevPlayerCountRef.current) {
      playFeedbackTone('lobbyJoin', muted);
    }
    prevPlayerCountRef.current = room.players.length;
  }, [room.status, room.players.length, muted]);

  useEffect(() => {
    setDraftNames(room.teamNames || { ...DEFAULT_TEAM_NAMES });
  }, [room.teamNames]);

  const getTeamName = (teamId: TeamId) =>
    room.teamNames?.[teamId] || DEFAULT_TEAM_NAMES[teamId];

  const commitTeamName = (teamId: TeamId) => {
    const cleaned = (draftNames[teamId] || '').trim().slice(0, 28);
    const nextVal = cleaned || DEFAULT_TEAM_NAMES[teamId];
    setDraftNames((prev) => ({ ...prev, [teamId]: nextVal }));
    if (nextVal !== getTeamName(teamId)) {
      onRenameTeam(teamId, nextVal);
    }
  };

  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?room=${room.code}`;
  }, [room.code]);

  const sortedStandings = useMemo(() => {
    return [...room.teamStandings].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.correctCount - a.correctCount;
    });
  }, [room.teamStandings]);

  const maxTeamScore = Math.max(1, ...sortedStandings.map((t) => t.score));

  const playersByTeam = useMemo(() => {
    const map: Record<TeamId, typeof room.players> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const p of room.players) {
      map[p.team].push(p);
    }
    return map;
  }, [room.players]);

  useEffect(() => {
    if (
      room.status === 'question' &&
      lastRoundToneRef.current !== room.currentIndex
    ) {
      lastRoundToneRef.current = room.currentIndex;
      playFeedbackTone('start', muted);
    }
  }, [room.status, room.currentIndex, muted]);

  useEffect(() => {
    if (prevStatusRef.current !== room.status) {
      if (room.status === 'reveal') {
        playFeedbackTone('reveal', muted);
      } else if (room.status === 'finished') {
        playFeedbackTone('finish', muted);
      }
      prevStatusRef.current = room.status;
    }
  }, [room.status, muted]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    lastRoundToneRef.current = -1;
    onReset();
  };

  const statusText =
    room.status === 'lobby'
      ? 'ห้องรอเริ่มแข่งขัน'
      : room.status === 'question'
        ? 'กำลังตอบคำถาม'
        : room.status === 'reveal'
          ? 'เฉลยคำตอบ'
          : 'จบการแข่งขัน';

  const podiumTop3 = sortedStandings.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Projector Room Control Bar */}
      <section className="rounded-xl border border-amber-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-rose-700">
              <span>โหมดครูผู้คุมเกม</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-600">{statusText}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-slate-700">ผู้เข้าแข่งขัน {room.players.length} คน</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{room.name}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <div className="rounded-xl bg-gradient-to-br from-[#13294B] to-[#233F70] px-5 py-2.5 text-white border-b-2 border-amber-400">
              <div className="text-[11px] font-semibold text-amber-200">รหัสห้องแข่งขัน</div>
              <div className="font-mono-tabular text-2xl font-extrabold tracking-[0.22em] text-white">
                {room.code}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4 text-amber-700" />}
              <span>{copied ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์ให้นักเรียน'}</span>
            </button>
          </div>
        </div>

        {/* Teacher Action Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {room.status === 'lobby' && (
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-[#E11D48] to-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white transition-transform hover:scale-[1.01] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                <span>เริ่มการแข่งขัน ({room.totalQuestions} ข้อ)</span>
              </button>
            )}

            {room.status === 'question' && (
              <>
                <button
                  type="button"
                  onClick={onReveal}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  <span>เฉลยคำตอบทันที</span>
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>ข้ามไปข้อถัดไป</span>
                </button>
              </>
            )}

            {room.status === 'reveal' && (
              <button
                type="button"
                onClick={onNext}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-[#E11D48] to-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white transition-transform hover:scale-[1.01] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
                <span>
                  {room.currentIndex + 1 >= room.totalQuestions ? 'ดูผลสรุปการแข่งขัน' : 'ข้อถัดไป'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleResetClick}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                confirmReset
                  ? 'bg-red-700 text-white hover:bg-red-800'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>{confirmReset ? 'ยืนยันเริ่มคะแนนใหม่' : 'เริ่มคะแนนใหม่'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                setMuted(false);
                playFeedbackTone('start', false);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="h-4 w-4 text-amber-700" />
              <span>ทดสอบเสียงเกม</span>
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAudio();
                setMuted((m) => !m);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4 text-rose-600" />}
              <span>{muted ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Lobby View: Vibrant 5-Team Roster */}
      {room.status === 'lobby' && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">รายชื่อผู้เข้าแข่งขันทั้ง 5 กลุ่ม</h2>
              <p className="text-sm text-slate-600">
                ให้นักเรียนเปิดเว็บนี้บนโทรศัพท์มือถือ กรอกรหัสห้อง{' '}
                <strong className="font-mono-tabular text-rose-700">{room.code}</strong> หรือเปิดลิงก์ที่คัดลอกไว้
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800 tabular-nums">
              <Users className="h-4 w-4 text-amber-600" />
              <span>เข้าร่วมแล้ว {room.players.length} คน</span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {([1, 2, 3, 4, 5] as TeamId[]).map((teamId) => {
              const meta = TEAM_META[teamId];
              const members = playersByTeam[teamId];
              return (
                <div
                  key={teamId}
                  className="flex flex-col rounded-xl border p-4 transition-colors"
                  style={{ backgroundColor: meta.softBg, borderColor: meta.border }}
                >
                  <div className="space-y-2 border-b pb-3" style={{ borderColor: meta.border }}>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold text-white shadow-xs"
                        style={{ background: meta.gradient }}
                      >
                        {meta.chineseNum}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold text-slate-700">
                        {members.length} คน
                      </span>
                    </div>

                    <div className="relative">
                      <input
                        type="text"
                        maxLength={28}
                        aria-label={`ชื่อ${meta.label}`}
                        value={draftNames[teamId] ?? ''}
                        onChange={(e) =>
                          setDraftNames((prev) => ({ ...prev, [teamId]: e.target.value }))
                        }
                        onBlur={() => commitTeamName(teamId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.currentTarget.blur();
                          }
                        }}
                        className="w-full rounded-lg border border-white/80 bg-white/90 py-1.5 pl-2.5 pr-7 text-sm font-extrabold text-slate-900 focus:border-slate-500 focus:bg-white focus:outline-none"
                      />
                      <Pencil className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div className="mt-3 flex-1 space-y-1.5">
                    {members.length === 0 ? (
                      <p className="text-xs text-slate-500">รอสมาชิกเข้าร่วม...</p>
                    ) : (
                      members.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-md bg-white/80 px-2.5 py-1.5 text-sm font-semibold text-slate-800"
                        >
                          <span className="truncate">{p.name}</span>
                          {!p.connected && (
                            <span className="text-[11px] text-slate-400 shrink-0">ออฟไลน์</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Round: Teacher Projector Displays Only Round Progress & Live 5-Team Scores */}
      {(room.status === 'question' || room.status === 'reveal') && (
        <section className="relative overflow-hidden rounded-2xl border border-amber-200 bg-white p-6 sm:p-8">
          <ConfettiBurst active={room.status === 'reveal'} />

          {/* Round & Countdown Strip (No question text shown on teacher screen) */}
          <div className="rounded-xl bg-gradient-to-r from-[#13294B] via-[#1C3664] to-[#4A1942] p-5 text-white border-b-4 border-amber-400">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono-tabular text-2xl font-extrabold text-amber-300">
                  ข้อ {room.currentIndex + 1} / {room.totalQuestions}
                </span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="text-sm font-bold text-blue-100">
                  {room.status === 'question'
                    ? 'คำถามกำลังแสดงบนหน้าจอนักเรียน'
                    : 'หมดเวลา / เฉลยบนหน้าจอนักเรียนแล้ว'}
                </span>
              </div>

              <div className="font-mono-tabular text-base font-extrabold text-white">
                ส่งคำตอบแล้ว {room.questionStats?.answeredPlayerIds.length ?? 0} / {room.players.length} คน
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-white px-4 py-3 text-slate-900">
              <CountdownReadout
                endsAt={room.questionEndsAt}
                durationSec={room.durationSec}
                clockOffsetMs={clockOffsetMs}
                active={room.status === 'question'}
                muted={muted}
                enableTicks
              />
            </div>
          </div>

          {/* Full-Width 5-Team Total Scoreboard */}
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <h2 className="text-xl font-extrabold text-slate-900">คะแนนรวมแต่ละกลุ่ม</h2>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-amber-700">อัปเดตคะแนนสดอัตโนมัติ</span>
                <button
                  type="button"
                  onClick={() => setEditingBoardNames((v) => !v)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{editingBoardNames ? 'เสร็จสิ้น' : 'แก้ไขชื่อกลุ่ม'}</span>
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {sortedStandings.map((team, rank) => {
                const meta = TEAM_META[team.team];
                const barWidth = Math.round((team.score / maxTeamScore) * 100);
                return (
                  <div
                    key={team.team}
                    className="rounded-xl border-2 p-4 sm:p-5 transition-all"
                    style={{ backgroundColor: meta.softBg, borderColor: meta.border }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <span className="font-mono-tabular w-8 text-2xl font-extrabold text-slate-500 shrink-0">
                          #{rank + 1}
                        </span>
                        <span
                          className="flex h-12 w-12 items-center justify-center rounded-xl text-xl font-extrabold text-white shadow-sm shrink-0"
                          style={{ background: meta.gradient }}
                        >
                          {meta.chineseNum}
                        </span>
                        <div className="min-w-0 flex-1">
                          {editingBoardNames ? (
                            <input
                              type="text"
                              maxLength={28}
                              value={draftNames[team.team] ?? ''}
                              onChange={(e) =>
                                setDraftNames((prev) => ({
                                  ...prev,
                                  [team.team]: e.target.value,
                                }))
                              }
                              onBlur={() => commitTeamName(team.team)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                }
                              }}
                              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-lg font-extrabold text-slate-900 focus:border-slate-600 focus:outline-none"
                            />
                          ) : (
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-xl font-extrabold text-slate-900">
                                {getTeamName(team.team)}
                              </span>
                            </div>
                          )}
                          <div className="mt-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                            สมาชิก {team.memberCount} คน · ตอบถูกสะสม {team.correctCount} ครั้ง
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[11px] font-bold text-slate-500">คะแนนรวม</div>
                        <div className="font-mono-tabular text-3xl sm:text-4xl font-extrabold text-slate-900">
                          {team.score}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 h-3.5 w-full overflow-hidden rounded-full bg-white/90">
                      <div
                        className="h-full rounded-full transition-[width] duration-300 ease-out"
                        style={{
                          width: `${team.score > 0 ? Math.max(4, barWidth) : 0}%`,
                          background: meta.gradient,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Finished Summary View with Colorful Podium */}
      {room.status === 'finished' && (
        <section className="relative overflow-hidden rounded-xl border border-amber-200 bg-white p-6 sm:p-8">
          <ConfettiBurst active />

          <div className="flex flex-col items-center text-center border-b border-slate-200 pb-6">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-sm">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900">สรุปผลการแข่งขัน</h2>
            {sortedStandings[0] && (
              <p className="mt-1 text-base font-bold text-rose-700">
                แชมป์ประจำสนาม: {getTeamName(sortedStandings[0].team)} · {sortedStandings[0].score} คะแนน
              </p>
            )}

            {/* Top 3 Podium */}
            <div className="mt-6 grid w-full max-w-2xl grid-cols-3 items-end gap-3">
              {[podiumTop3[1], podiumTop3[0], podiumTop3[2]].map((standing, pos) => {
                if (!standing) return <div key={pos} />;
                const rank = pos === 1 ? 1 : pos === 0 ? 2 : 3;
                const meta = TEAM_META[standing.team];
                const heightClass = rank === 1 ? 'h-32' : rank === 2 ? 'h-24' : 'h-20';
                return (
                  <div key={standing.team} className="flex flex-col items-center">
                    <div className="mb-2 text-xs font-extrabold text-slate-900 text-center">
                      {getTeamName(standing.team)}
                    </div>
                    <div
                      className={`flex w-full flex-col items-center justify-center rounded-t-xl text-white shadow-sm ${heightClass}`}
                      style={{ background: meta.gradient }}
                    >
                      <span className="font-mono-tabular text-xs font-bold opacity-90">
                        อันดับ {rank}
                      </span>
                      <span className="font-mono-tabular text-2xl font-extrabold">
                        {standing.score}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-slate-700">อันดับคะแนนรวมทั้ง 5 กลุ่ม</h3>
              <div className="mt-3 space-y-2.5">
                {sortedStandings.map((team, idx) => {
                  const meta = TEAM_META[team.team];
                  return (
                    <div
                      key={team.team}
                      className="flex items-center justify-between rounded-xl border px-4 py-3"
                      style={{ backgroundColor: meta.softBg, borderColor: meta.border }}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-sm font-extrabold text-slate-600">
                          #{idx + 1}
                        </span>
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                          style={{ background: meta.gradient }}
                        >
                          {meta.chineseNum}
                        </span>
                        <div>
                          <div className="font-extrabold text-slate-900">
                            {getTeamName(team.team)}
                          </div>
                          <div className="text-xs text-slate-600 tabular-nums">
                            สมาชิก {team.memberCount} คน · ตอบถูก {team.correctCount} ครั้ง
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xl font-extrabold text-slate-900">
                        {team.score} คะแนน
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-700">ผู้ทำคะแนนรายบุคคล</h3>
              <div className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
                {room.players.length === 0 ? (
                  <p className="p-4 text-sm text-slate-500">ไม่มีข้อมูลผู้เล่น</p>
                ) : (
                  room.players.slice(0, 10).map((p, idx) => (
                    <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-tabular w-5 font-bold text-slate-500">
                          {idx + 1}.
                        </span>
                        <span className="truncate font-bold text-slate-900">{p.name}</span>
                        <span
                          className="text-xs font-semibold shrink-0"
                          style={{ color: TEAM_META[p.team].accent }}
                        >
                          · {getTeamName(p.team)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums shrink-0">
                        <span className="text-xs text-slate-500">ถูก {p.correctCount} ข้อ</span>
                        <span className="font-mono-tabular font-extrabold text-slate-900">{p.score}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
