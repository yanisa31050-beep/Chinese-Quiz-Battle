import { type FormEvent, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, LogOut, Monitor, Smartphone } from 'lucide-react';
import { SoloPracticeView } from './components/SoloPracticeView';
import { StudentPlayView } from './components/StudentPlayView';
import { TeacherStageView } from './components/TeacherStageView';
import { useQuizRoom } from './hooks/useQuizRoom';
import { DEFAULT_TEAM_NAMES, TEAM_META, type TeamId } from './shared/quizData';
import { unlockAudio } from './utils/speech';

type AppView = 'battle' | 'practice' | 'bank';

export default function App() {
  const {
    session,
    roomState,
    connectionStatus,
    errorMsg,
    clockOffsetMs,
    createRoom,
    joinRoom,
    leaveRoom,
    startGame,
    revealAnswer,
    nextQuestion,
    resetGame,
    renameTeam,
    submitAnswer,
    clearError,
  } = useQuizRoom();

  const [activeView, setActiveView] = useState<AppView>('battle');

  // Teacher create form
  const [roomName, setRoomName] = useState('ทบทวนก่อนสอบกลางภาค');
  const [durationSec, setDurationSec] = useState<15 | 20 | 30>(20);
  const [questionCount, setQuestionCount] = useState<30 | 15>(30);
  const [showTeamInputs, setShowTeamInputs] = useState(false);
  const [customTeamNames, setCustomTeamNames] = useState<Record<TeamId, string>>({
    ...DEFAULT_TEAM_NAMES,
  });
  const [creating, setCreating] = useState(false);

  // Student join form
  const [joinCode, setJoinCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<TeamId>(1);
  const [previewTeamNames, setPreviewTeamNames] = useState<Record<TeamId, string> | null>(null);
  const [joining, setJoining] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setJoinCode(roomParam.trim().toUpperCase().slice(0, 6));
      setActiveView('battle');
    }
  }, []);

  useEffect(() => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) {
      setPreviewTeamNames(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/rooms/${encodeURIComponent(code)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { exists?: boolean; teamNames?: Record<TeamId, string> } | null) => {
        if (!cancelled && data?.exists && data.teamNames) {
          setPreviewTeamNames(data.teamNames);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [joinCode]);

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    unlockAudio();
    setFormError(null);
    clearError();
    setCreating(true);
    try {
      await createRoom({
        name: roomName.trim() || 'ทบทวนก่อนสอบกลางภาค',
        durationSec,
        questionCount,
        shuffleQuestions: questionCount === 15,
        teamNames: customTeamNames,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ไม่สามารถสร้างห้องได้');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    unlockAudio();
    setFormError(null);
    clearError();
    setJoining(true);
    try {
      await joinRoom({
        code: joinCode,
        name: playerName,
        team: selectedTeam,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมห้องได้');
    } finally {
      setJoining(false);
    }
  };

  const inActiveRoom = Boolean(session);
  const displayError = formError || errorMsg;

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      {/* 3-Zone Top Bar with Festive Imperial Gradient & Gold Trim */}
      <header className="border-b-4 border-amber-400 bg-gradient-to-r from-[#13294B] via-[#1C3664] to-[#7A1C38] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => {
              if (!inActiveRoom) setActiveView('battle');
            }}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Chinese Quiz Battle
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          {!inActiveRoom ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-blue-100">
              <button
                type="button"
                onClick={() => setActiveView('battle')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === 'battle'
                    ? 'text-amber-300 underline underline-offset-8 decoration-2'
                    : 'hover:text-white hover:underline hover:underline-offset-8'
                }`}
              >
                ห้องแข่งขันสด
              </button>
              <button
                type="button"
                onClick={() => setActiveView('practice')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === 'practice'
                    ? 'text-amber-300 underline underline-offset-8 decoration-2'
                    : 'hover:text-white hover:underline hover:underline-offset-8'
                }`}
              >
                ฝึกซ้อมเดี่ยว
              </button>
              <button
                type="button"
                onClick={() => setActiveView('bank')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === 'bank'
                    ? 'text-amber-300 underline underline-offset-8 decoration-2'
                    : 'hover:text-white hover:underline hover:underline-offset-8'
                }`}
              >
                คลังคำศัพท์ 30 ข้อ
              </button>
            </nav>
          ) : (
            <div className="hidden sm:flex items-center gap-2 text-sm font-semibold text-amber-200 whitespace-nowrap shrink-0">
              <span>ห้องแข่งขัน {session?.code}</span>
              <span aria-hidden="true">·</span>
              <span>{session?.role === 'host' ? 'หน้าจอครู' : 'ผู้เข้าแข่งขัน'}</span>
            </div>
          )}

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            {inActiveRoom ? (
              <button
                type="button"
                onClick={leaveRoom}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-white/15 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>ออกจากห้อง</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView(activeView === 'practice' ? 'battle' : 'practice')}
                className="min-h-[40px] rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {activeView === 'practice' ? 'กลับหน้าแข่งขัน' : 'เริ่มฝึกซ้อม'}
              </button>
            )}
          </div>
        </div>

        {/* Mobile sub-navigation when not in a room */}
        {!inActiveRoom && (
          <nav className="flex md:hidden items-center justify-center gap-5 border-t border-white/15 px-4 py-2.5 text-xs font-semibold text-blue-100">
            <button
              type="button"
              onClick={() => setActiveView('battle')}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'battle' ? 'text-amber-300 font-extrabold' : ''
              }`}
            >
              ห้องแข่งขันสด
            </button>
            <button
              type="button"
              onClick={() => setActiveView('practice')}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'practice' ? 'text-amber-300 font-extrabold' : ''
              }`}
            >
              ฝึกซ้อมเดี่ยว
            </button>
            <button
              type="button"
              onClick={() => setActiveView('bank')}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'bank' ? 'text-amber-300 font-extrabold' : ''
              }`}
            >
              คลังคำศัพท์ 30 ข้อ
            </button>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {inActiveRoom && connectionStatus === 'reconnecting' && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900">
            กำลังเชื่อมต่อกับห้องแข่งขันใหม่อัตโนมัติ...
          </div>
        )}

        {displayError && (
          <div className="mb-5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
            {displayError}
          </div>
        )}

        {/* Active Room Screens */}
        {inActiveRoom ? (
          roomState ? (
            session?.role === 'host' ? (
              <TeacherStageView
                room={roomState}
                clockOffsetMs={clockOffsetMs}
                onStart={startGame}
                onReveal={revealAnswer}
                onNext={nextQuestion}
                onReset={resetGame}
                onRenameTeam={renameTeam}
              />
            ) : (
              <StudentPlayView
                room={roomState}
                playerId={session?.playerId}
                playerName={session?.name || playerName}
                team={session?.team || selectedTeam}
                clockOffsetMs={clockOffsetMs}
                onSubmitAnswer={submitAnswer}
              />
            )
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-600">
              กำลังเชื่อมต่อเข้าสู่ห้อง {session?.code}...
            </div>
          )
        ) : activeView === 'practice' ? (
          <SoloPracticeView key="practice" initialTab="practice" />
        ) : activeView === 'bank' ? (
          <SoloPracticeView key="bank" initialTab="bank" />
        ) : (
          /* Multiplayer Lobby Entry */
          <div className="space-y-8">
            {/* Colorful Arena Banner */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#13294B] via-[#263C73] to-[#8E1D3B] p-6 sm:p-8 text-white border-b-4 border-amber-400">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl space-y-2.5">
                  <div className="text-xs font-extrabold tracking-wide text-amber-300">
                    ศึกประลองเซียนภาษาจีน · MIDTERM REVIEW
                  </div>
                  <h1
                    className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
                    style={{ textWrap: 'balance' }}
                  >
                    แข่งขันตอบคำถามภาษาจีนแบบเรียลไทม์สำหรับ 5 กลุ่ม
                  </h1>
                  <p className="text-sm sm:text-base text-blue-100">
                    ครูสร้างห้องเพื่อควบคุมเกมและแสดงคะแนนสดบนจอโปรเจกเตอร์ นักเรียนเข้าร่วมผ่านรหัสห้อง 6 หลักบนโทรศัพท์มือถือได้ทันที
                  </p>
                </div>

                {/* Decorative Chinese Lantern & 5-Team Palette Motif */}
                <div className="flex items-center gap-3 self-start lg:self-center shrink-0">
                  {([1, 2, 3, 4, 5] as TeamId[]).map((tid) => (
                    <div
                      key={tid}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-base font-extrabold text-white shadow-sm ring-2 ring-white/20"
                      style={{ background: TEAM_META[tid].gradient }}
                      title={`${TEAM_META[tid].label} · ${TEAM_META[tid].mascotName}`}
                    >
                      {TEAM_META[tid].chineseNum}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Balanced 2-Column Setup */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
              {/* Teacher Create Room */}
              <form
                onSubmit={handleCreateRoom}
                className="flex flex-col justify-between rounded-xl border border-rose-200 bg-white p-6 shadow-xs"
              >
                <div className="space-y-5">
                  <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#E11D48] to-[#B91C1C] text-white">
                      <Monitor className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">สำหรับครูผู้สอน</h2>
                      <p className="text-xs text-slate-500">สร้างห้องแข่งขันและเปิดขึ้นจอโปรเจกเตอร์</p>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="roomName" className="block text-sm font-bold text-slate-800">
                      ชื่อห้องแข่งขัน
                    </label>
                    <input
                      id="roomName"
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="ทบทวนก่อนสอบกลางภาค"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-sm font-bold text-slate-800">เวลาต่อข้อ</span>
                      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                        {([15, 20, 30] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setDurationSec(sec)}
                            className={`min-h-[40px] rounded-lg border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                              durationSec === sec
                                ? 'border-rose-600 bg-rose-600 text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {sec} วิ
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-sm font-bold text-slate-800">จำนวนคำถาม</span>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuestionCount(30)}
                          className={`min-h-[40px] rounded-lg border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            questionCount === 30
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          ทั้งหมด 30 ข้อ
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuestionCount(15)}
                          className={`min-h-[40px] rounded-lg border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            questionCount === 15
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          สุ่ม 15 ข้อ
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowTeamInputs((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                    >
                      {showTeamInputs ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      <span>{showTeamInputs ? 'ซ่อนการตั้งชื่อ 5 กลุ่ม' : 'ตั้งชื่อทั้ง 5 กลุ่มล่วงหน้า (หรือแก้ในห้องได้)'}</span>
                    </button>

                    {showTeamInputs && (
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {([1, 2, 3, 4, 5] as TeamId[]).map((tid) => (
                          <div key={tid} className="flex items-center gap-2">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-extrabold text-white"
                              style={{ background: TEAM_META[tid].gradient }}
                            >
                              {TEAM_META[tid].chineseNum}
                            </span>
                            <input
                              type="text"
                              maxLength={28}
                              value={customTeamNames[tid]}
                              onChange={(e) =>
                                setCustomTeamNames((prev) => ({ ...prev, [tid]: e.target.value }))
                              }
                              placeholder={DEFAULT_TEAM_NAMES[tid]}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-rose-500 focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <button
                    type="submit"
                    disabled={creating}
                    className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-[#E11D48] to-[#B91C1C] px-5 py-3 text-sm font-extrabold text-white transition-transform hover:scale-[1.01] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {creating ? 'กำลังสร้างห้อง...' : 'สร้างห้องแข่งขัน'}
                  </button>
                </div>
              </form>

              {/* Student Join Room */}
              <form
                onSubmit={handleJoinRoom}
                className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-6 shadow-xs"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950">
                      <Smartphone className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">สำหรับนักเรียน</h2>
                      <p className="text-xs text-slate-500">กรอกรหัสห้องจากหน้าจอครูเพื่อเข้ากลุ่มแข่งขัน</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="joinCode" className="block text-sm font-bold text-slate-800">
                        รหัสห้อง 6 หลัก
                      </label>
                      <input
                        id="joinCode"
                        type="text"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="เช่น A1B2C3"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono-tabular text-sm font-bold tracking-widest uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="playerName" className="block text-sm font-bold text-slate-800">
                        ชื่อเล่น
                      </label>
                      <input
                        id="playerName"
                        type="text"
                        maxLength={28}
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="ชื่อเล่นของฉัน"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-bold text-slate-800">เลือกกลุ่มแข่งขัน</span>
                    <div className="mt-1.5 grid grid-cols-5 gap-2">
                      {([1, 2, 3, 4, 5] as TeamId[]).map((teamId) => {
                        const meta = TEAM_META[teamId];
                        const active = selectedTeam === teamId;
                        const customLabel = previewTeamNames?.[teamId] || meta.label;
                        return (
                          <button
                            key={teamId}
                            type="button"
                            onClick={() => setSelectedTeam(teamId)}
                            className={`flex min-h-[60px] flex-col items-center justify-center rounded-xl border-2 p-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                              active ? 'text-white shadow-xs scale-[1.03]' : 'text-slate-800 hover:brightness-95'
                            }`}
                            style={{
                              background: active ? meta.gradient : meta.softBg,
                              borderColor: active ? meta.accent : meta.border,
                            }}
                          >
                            <span className="text-base font-extrabold">{meta.chineseNum}</span>
                            <span className="mt-0.5 w-full truncate text-center text-[11px]">
                              {customLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-xs font-semibold" style={{ color: TEAM_META[selectedTeam].accent }}>
                      เลือก: {previewTeamNames?.[selectedTeam] || DEFAULT_TEAM_NAMES[selectedTeam]}
                    </p>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <button
                    type="submit"
                    disabled={joining}
                    className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-5 py-3 text-sm font-extrabold text-white transition-transform hover:scale-[1.01] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {joining ? 'กำลังเข้าร่วม...' : 'เข้าร่วมเกม'}
                  </button>
                </div>
              </form>
            </div>

            {/* Colorful Curriculum Coverage Summary */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                <div className="text-xs font-extrabold text-rose-700">01. หมวดสื่อบันเทิง</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  看 · 电视 · 电影 · 节目 · 天天
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  คำศัพท์และประโยคสนทนาเรื่องการดูโทรทัศน์และภาพยนตร์
                </p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <div className="text-xs font-extrabold text-blue-700">
                  02. หมวดสถานที่และการเดินทาง
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  火车站 · 飞机场 · 电影院 · 饭店
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  ยานพาหนะ สถานที่สำคัญ และการถามตอบตำแหน่งที่อยู่
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="text-xs font-extrabold text-emerald-700">03. หมวดงานอดิเรก</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  看书 · 听音乐 · 唱歌 · 跳舞 · 上网
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  กิจกรรมยามว่างและความชอบ พร้อมเสียงอ่านพินอินทุกข้อ
                </p>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
