import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Trophy, Users, Volume2, VolumeX, X } from 'lucide-react';
import {
  DEFAULT_TEAM_NAMES,
  getTierByScore,
  LEVEL_LABELS,
  TEAM_META,
  type RoomSnapshot,
  type TeamId,
} from '../shared/quizData';
import { CHOICE_THEMES } from '../utils/choiceStyles';
import { playFeedbackTone, speakChinese, unlockAudio } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';
import { CountdownReadout } from './CountdownReadout';

interface StudentPlayViewProps {
  room: RoomSnapshot;
  playerId: string | undefined;
  playerName: string;
  team: TeamId;
  clockOffsetMs: number;
  onSubmitAnswer: (slot: number) => void;
}

export function StudentPlayView({
  room,
  playerId,
  playerName,
  team,
  clockOffsetMs,
  onSubmitAnswer,
}: StudentPlayViewProps) {
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const lastRoundRef = useRef<number>(-1);
  const lastRevealRoundRef = useRef<number>(-1);

  const me = useMemo(
    () => room.players.find((p) => p.id === playerId) || null,
    [room.players, playerId]
  );

  const activeTeamId = (me?.team ?? team) as TeamId;
  const myTeamMeta = TEAM_META[activeTeamId];
  const getTeamName = (tid: TeamId) => room.teamNames?.[tid] || DEFAULT_TEAM_NAMES[tid];
  const myTeamName = getTeamName(activeTeamId);

  const sortedStandings = useMemo(() => {
    return [...room.teamStandings].sort((a, b) => b.score - a.score);
  }, [room.teamStandings]);

  const myTeamRank = sortedStandings.findIndex((t) => t.team === activeTeamId) + 1;
  const myTeamScore = room.teamStandings.find((t) => t.team === activeTeamId)?.score ?? 0;

  const teammates = useMemo(
    () => room.players.filter((p) => p.team === (me?.team ?? team)),
    [room.players, me?.team, team]
  );

  const prevStatusRef = useRef<string>(room.status);

  useEffect(() => {
    if (lastRoundRef.current !== room.currentIndex) {
      lastRoundRef.current = room.currentIndex;
      setPendingSlot(null);
      if (room.status === 'question') {
        playFeedbackTone('start', muted);
      }
    }
  }, [room.currentIndex, room.status, muted]);

  useEffect(() => {
    if (
      room.status === 'reveal' &&
      lastRevealRoundRef.current !== room.currentIndex
    ) {
      lastRevealRoundRef.current = room.currentIndex;
      if (room.myAnswer) {
        playFeedbackTone(room.myAnswer.correct ? 'correct' : 'wrong', muted);
      } else {
        playFeedbackTone('wrong', muted);
      }
    }
  }, [room.status, room.currentIndex, room.myAnswer, muted]);

  useEffect(() => {
    if (prevStatusRef.current !== room.status && room.status === 'finished') {
      playFeedbackTone('finish', muted);
    }
    prevStatusRef.current = room.status;
  }, [room.status, muted]);

  const handleChoose = (slot: number) => {
    if (room.status !== 'question' || room.myAnswer || pendingSlot !== null) return;
    unlockAudio();
    playFeedbackTone('submit', muted);
    setPendingSlot(slot);
    onSubmitAnswer(slot);
  };

  const handleSpeak = (text: string) => {
    const ok = speakChinese(text);
    if (!ok) {
      setSpeechNotice('อุปกรณ์นี้ไม่รองรับเสียงอ่านภาษาจีน');
      setTimeout(() => setSpeechNotice(null), 3000);
    }
  };

  const selectedSlot = room.myAnswer ? room.myAnswer.slot : pendingSlot;
  const isCorrectReveal = room.status === 'reveal' && Boolean(room.myAnswer?.correct);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Student Header Summary with Team Accent */}
      <section
        className="rounded-xl border bg-white p-4 sm:p-5"
        style={{ borderColor: myTeamMeta.border }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold text-white"
              style={{ background: myTeamMeta.gradient }}
            >
              {myTeamMeta.chineseNum}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
                <span>ห้อง {room.code}</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: myTeamMeta.accent }}>
                  {myTeamName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getTierByScore(myTeamScore)}</span>
              </div>
              <h1 className="mt-0.5 text-lg font-extrabold text-slate-900">{me?.name ?? playerName}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] font-semibold text-slate-500">คะแนนทีม / ส่วนตัว</div>
              <div className="font-mono-tabular text-base font-extrabold text-slate-900">
                {myTeamScore} <span className="text-slate-400 font-normal">/</span> {me?.score ?? 0}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-rose-600" />}
            </button>
          </div>
        </div>
      </section>

      {/* Lobby Waiting Room */}
      {room.status === 'lobby' && (
        <section
          className="rounded-xl border bg-white p-6 text-center"
          style={{ borderColor: myTeamMeta.border }}
        >
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-extrabold text-white shadow-sm"
            style={{ background: myTeamMeta.gradient }}
          >
            {myTeamMeta.chineseNum}
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">
            เข้าร่วม {myTeamName} สำเร็จ
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            รอคุณครูเริ่มการแข่งขัน เมื่อเริ่มเกมแล้วคำถามจะปรากฏบนหน้าจอนี้ทันที
          </p>

          <div
            className="mt-6 rounded-xl border p-4 text-left"
            style={{ backgroundColor: myTeamMeta.softBg, borderColor: myTeamMeta.border }}
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" style={{ color: myTeamMeta.accent }} />
                <span>สมาชิกใน {myTeamName}</span>
              </span>
              <span className="tabular-nums">{teammates.length} คน</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2 text-sm font-semibold text-slate-800">
              {teammates.map((mate) => (
                <span
                  key={mate.id}
                  className={`rounded-md bg-white/90 px-2.5 py-1 ${
                    mate.id === playerId ? 'font-extrabold ring-1 ring-slate-300' : ''
                  }`}
                >
                  {mate.name}
                  {mate.id === playerId ? ' (ฉัน)' : ''}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Question / Reveal Play Card */}
      {(room.status === 'question' || room.status === 'reveal') && room.currentQuestion && (
        <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <ConfettiBurst active={isCorrectReveal} />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600 tabular-nums">
            <span className="text-rose-700">
              ข้อ {room.currentQuestion.index + 1} / {room.currentQuestion.total}
            </span>
            <span>
              หมวด{room.currentQuestion.topic} · {LEVEL_LABELS[room.currentQuestion.level]}
            </span>
          </div>

          <div className="mt-3">
            <CountdownReadout
              endsAt={room.questionEndsAt}
              durationSec={room.durationSec}
              clockOffsetMs={clockOffsetMs}
              active={room.status === 'question'}
              muted={muted}
              enableTicks={selectedSlot === null}
            />
          </div>

          {/* Prompt */}
          <div className="mt-5 rounded-xl bg-gradient-to-br from-[#13294B] via-[#1C3664] to-[#4A1942] px-4 py-6 text-center text-white border-b-4 border-amber-400">
            <div
              className="font-extrabold leading-snug text-white"
              style={{ fontSize: 'clamp(1.5rem, 6vw, 2.25rem)', textWrap: 'balance' }}
            >
              {room.currentQuestion.q}
            </div>
            <div className="mt-2 text-base font-semibold text-amber-300">
              {room.currentQuestion.p}
            </div>
            <div className="mt-4 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSpeak(room.currentQuestion!.speakText)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>ฟังเสียงโจทย์</span>
              </button>
              {speechNotice && <span className="text-xs text-amber-200">{speechNotice}</span>}
            </div>
          </div>

          {/* Colorful 4 Choices */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {room.currentQuestion.choices.map((choice, slot) => {
              const isReveal = room.status === 'reveal';
              const isSelected = selectedSlot === slot;
              const isCorrectChoice = isReveal && room.currentQuestion!.correctSlot === slot;
              const isWrongSelected = isReveal && isSelected && !isCorrectChoice;
              const locked = room.status !== 'question' || selectedSlot !== null;
              const theme = CHOICE_THEMES[slot % 4];

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={locked}
                  onClick={() => handleChoose(slot)}
                  className={`flex min-h-[68px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                    isCorrectChoice
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400/50'
                      : isWrongSelected
                        ? 'border-red-600 bg-red-50 text-red-950'
                        : isSelected
                          ? 'border-amber-500 bg-amber-50 text-slate-900 ring-2 ring-amber-300'
                          : 'text-slate-900 hover:brightness-[0.98]'
                  } ${locked ? 'cursor-default' : 'cursor-pointer active:scale-[0.98]'}`}
                  style={
                    !isCorrectChoice && !isWrongSelected && !isSelected
                      ? {
                          backgroundColor: theme.cardBg,
                          borderColor: theme.cardBorder,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono-tabular text-sm font-extrabold text-white shadow-xs"
                      style={{
                        backgroundColor: isCorrectChoice
                          ? '#059669'
                          : isWrongSelected
                            ? '#DC2626'
                            : isSelected
                              ? '#D97706'
                              : theme.badgeBg,
                      }}
                    >
                      {theme.letter}
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold leading-snug">{choice.primaryText}</div>
                      {isReveal && choice.zhText !== choice.primaryText && (
                        <div className="mt-0.5 text-sm font-semibold text-slate-700">
                          {choice.zhText}
                        </div>
                      )}
                    </div>
                  </div>

                  {isCorrectChoice && <Check className="h-5 w-5 shrink-0 text-emerald-700" />}
                  {isWrongSelected && <X className="h-5 w-5 shrink-0 text-red-700" />}
                </button>
              );
            })}
          </div>

          {/* Feedback Banner */}
          <div
            className={`mt-5 rounded-xl border px-4 py-3 text-center text-sm font-bold ${
              room.status === 'reveal' && room.myAnswer?.correct
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : room.status === 'reveal' && room.myAnswer && !room.myAnswer.correct
                  ? 'border-red-300 bg-red-50 text-red-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {room.status === 'question' ? (
              selectedSlot !== null ? (
                <span className="inline-flex items-center gap-2 text-amber-800">
                  <Clock className="h-4 w-4" />
                  <span>ส่งคำตอบข้อ {CHOICE_THEMES[selectedSlot].letter} แล้ว · รอคุณครูเฉลย</span>
                </span>
              ) : (
                <span>แตะเลือกคำตอบที่ถูกต้องภายในเวลาที่กำหนด</span>
              )
            ) : room.myAnswer ? (
              room.myAnswer.correct ? (
                <span className="inline-flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-700" />
                  <span>ถูกต้อง! +{room.myAnswer.points} คะแนนให้ {myTeamName}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <X className="h-4 w-4 text-red-700" />
                  <span>
                    ยังไม่ถูก · คำตอบที่ถูกคือข้อ {CHOICE_THEMES[room.currentQuestion.correctSlot ?? 0].letter}
                  </span>
                </span>
              )
            ) : (
              <span>
                หมดเวลา · คำตอบที่ถูกคือข้อ {CHOICE_THEMES[room.currentQuestion.correctSlot ?? 0].letter}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Finished Summary */}
      {room.status === 'finished' && (
        <section className="relative overflow-hidden rounded-xl border border-amber-200 bg-white p-6 text-center">
          <ConfettiBurst active />
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-sm">
            <Trophy className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-2xl font-extrabold text-slate-900">จบการแข่งขันแล้ว</h2>
          <p className="mt-1 text-sm font-semibold text-slate-600">
            {myTeamName} ได้อันดับที่ {myTeamRank} ด้วยคะแนนรวม {myTeamScore} คะแนน
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
            <div>
              <div className="text-xs font-semibold text-slate-500">คะแนนส่วนตัว</div>
              <div className="font-mono-tabular text-2xl font-extrabold text-slate-900">
                {me?.score ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">ตอบถูกทั้งหมด</div>
              <div className="font-mono-tabular text-2xl font-extrabold text-emerald-700">
                {me?.correctCount ?? 0} / {room.totalQuestions}
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2 text-left">
            {sortedStandings.map((t, idx) => {
              const m = TEAM_META[t.team];
              const isMine = t.team === activeTeamId;
              return (
                <div
                  key={t.team}
                  className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                    isMine ? 'font-extrabold ring-1 ring-amber-400' : ''
                  }`}
                  style={{
                    backgroundColor: isMine ? m.softBg : '#FFFFFF',
                    borderColor: isMine ? m.border : '#E2E8F0',
                  }}
                >
                  <span className="text-slate-900">
                    {idx + 1}. {getTeamName(t.team)}
                  </span>
                  <span className="font-mono-tabular font-extrabold text-slate-900">{t.score} คะแนน</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
