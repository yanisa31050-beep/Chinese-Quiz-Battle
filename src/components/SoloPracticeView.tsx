import { useMemo, useState } from 'react';
import { BookOpen, Check, RotateCcw, Search, Trophy, Volume2, X } from 'lucide-react';
import { LEVEL_LABELS, QUESTIONS, type QuizQuestion } from '../shared/quizData';
import { CHOICE_THEMES } from '../utils/choiceStyles';
import { playFeedbackTone, speakChinese } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';

interface SoloPracticeViewProps {
  initialTab?: 'practice' | 'bank';
}

const TOPICS = ['ทั้งหมด', 'สื่อบันเทิง', 'สถานที่และการเดินทาง', 'งานอดิเรก'] as const;

const TOPIC_ACCENTS: Record<string, string> = {
  สื่อบันเทิง: '#E11D48',
  สถานที่และการเดินทาง: '#2563EB',
  งานอดิเรก: '#059669',
};

function shuffleOptions(q: QuizQuestion) {
  const arr = [...q.opts];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function SoloPracticeView({ initialTab = 'practice' }: SoloPracticeViewProps) {
  const [subTab, setSubTab] = useState<'practice' | 'bank'>(initialTab);
  const [topicFilter, setTopicFilter] = useState<(typeof TOPICS)[number]>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');

  // Solo quiz state
  const [quizTopic, setQuizTopic] = useState<(typeof TOPICS)[number]>('ทั้งหมด');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOptId, setSelectedOptId] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showPinyin, setShowPinyin] = useState(true);
  const [seed, setSeed] = useState(1);

  const quizQuestions = useMemo(() => {
    const filtered =
      quizTopic === 'ทั้งหมด' ? QUESTIONS : QUESTIONS.filter((q) => q.topic === quizTopic);
    return filtered;
  }, [quizTopic]);

  const activeQuestion = quizQuestions[currentIdx] ?? quizQuestions[0];

  const shuffledOpts = useMemo(() => {
    if (!activeQuestion) return [];
    void seed;
    return shuffleOptions(activeQuestion);
  }, [activeQuestion, seed]);

  const bankQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return QUESTIONS.filter((item) => {
      if (topicFilter !== 'ทั้งหมด' && item.topic !== topicFilter) return false;
      if (!qLower) return true;
      const answerTh = item.opts.find((o) => o.id === item.correctId)?.th || '';
      return (
        item.q.toLowerCase().includes(qLower) ||
        item.p.toLowerCase().includes(qLower) ||
        answerTh.toLowerCase().includes(qLower)
      );
    });
  }, [topicFilter, searchQuery]);

  const handleRestart = (nextTopic: (typeof TOPICS)[number] = quizTopic) => {
    setQuizTopic(nextTopic);
    setCurrentIdx(0);
    setSelectedOptId(null);
    setScore(0);
    setCorrectCount(0);
    setFinished(false);
    setSeed((s) => s + 1);
  };

  const handleSelectOption = (optId: number) => {
    if (selectedOptId !== null || !activeQuestion) return;
    setSelectedOptId(optId);
    const isCorrect = optId === activeQuestion.correctId;
    if (isCorrect) {
      const pts = 10 + (activeQuestion.level === 3 ? 5 : 0);
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
      playFeedbackTone('correct', false);
    } else {
      playFeedbackTone('wrong', false);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= quizQuestions.length) {
      setFinished(true);
      playFeedbackTone('finish', false);
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedOptId(null);
  };

  const isCorrectAnswered =
    selectedOptId !== null && activeQuestion && selectedOptId === activeQuestion.correctId;

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-200/80 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">ทบทวนก่อนสอบกลางภาค</h1>
          <p className="text-sm text-slate-600">
            ฝึกทำข้อสอบเดี่ยวพร้อมเสียงอ่านภาษาจีน หรือเปิดดูคลังคำศัพท์และประโยคทั้ง 30 ข้อ
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-amber-200 bg-amber-50/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('practice')}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'practice'
                ? 'bg-[#B91C1C] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            โหมดฝึกซ้อมเดี่ยว
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bank')}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'bank'
                ? 'bg-[#12243F] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            คลังคำศัพท์ 30 ข้อ
          </button>
        </div>
      </div>

      {subTab === 'practice' && (
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Topic Filter & Pinyin Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
              {TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleRestart(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    quizTopic === t
                      ? 'bg-gradient-to-r from-[#13294B] to-[#2563EB] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 select-none">
              <input
                type="checkbox"
                checked={showPinyin}
                onChange={(e) => setShowPinyin(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>แสดงพินอิน</span>
            </label>
          </div>

          {!finished && activeQuestion ? (
            <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6">
              <ConfettiBurst active={Boolean(isCorrectAnswered)} />

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs font-bold text-slate-600 tabular-nums">
                <span>
                  <span className="text-rose-700">
                    ข้อ {currentIdx + 1} / {quizQuestions.length}
                  </span>{' '}
                  ·{' '}
                  <span style={{ color: TOPIC_ACCENTS[activeQuestion.topic] ?? '#2563EB' }}>
                    หมวด{activeQuestion.topic}
                  </span>{' '}
                  · {LEVEL_LABELS[activeQuestion.level]}
                </span>
                <span className="font-mono-tabular text-sm font-extrabold text-amber-700">
                  คะแนนสะสม: {score}
                </span>
              </div>

              <div className="mt-5 rounded-xl bg-gradient-to-br from-[#13294B] via-[#1C3664] to-[#4A1942] px-6 py-7 text-center text-white border-b-4 border-amber-400">
                <h2
                  className="mx-auto max-w-xl font-extrabold leading-snug text-white"
                  style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.5rem)', textWrap: 'balance' }}
                >
                  {activeQuestion.q}
                </h2>
                {showPinyin && (
                  <p className="mt-2 text-base font-semibold text-amber-300">{activeQuestion.p}</p>
                )}
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => speakChinese(activeQuestion.speakText)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>ฟังเสียงอ่านภาษาจีน</span>
                  </button>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {shuffledOpts.map((opt, idx) => {
                  const isAnswered = selectedOptId !== null;
                  const isCorrect = opt.id === activeQuestion.correctId;
                  const isSelected = selectedOptId === opt.id;
                  const theme = CHOICE_THEMES[idx % 4];

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`flex min-h-[68px] items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                        isAnswered && isCorrect
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400/50'
                          : isAnswered && isSelected && !isCorrect
                            ? 'border-red-600 bg-red-50 text-red-950'
                            : 'text-slate-900 hover:brightness-[0.98]'
                      } ${isAnswered ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'}`}
                      style={
                        !isAnswered
                          ? { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }
                          : undefined
                      }
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono-tabular text-sm font-extrabold text-white shadow-xs"
                          style={{
                            backgroundColor:
                              isAnswered && isCorrect
                                ? '#059669'
                                : isAnswered && isSelected && !isCorrect
                                  ? '#DC2626'
                                  : theme.badgeBg,
                          }}
                        >
                          {theme.letter}
                        </span>
                        <div>
                          <div className="text-base font-extrabold">{opt.th}</div>
                          {isAnswered && opt.zh !== opt.th && (
                            <div className="text-sm font-semibold text-slate-600">{opt.zh}</div>
                          )}
                        </div>
                      </div>

                      {isAnswered && isCorrect && <Check className="h-5 w-5 shrink-0 text-emerald-700" />}
                      {isAnswered && isSelected && !isCorrect && (
                        <X className="h-5 w-5 shrink-0 text-red-700" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOptId !== null && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <div className="text-sm font-bold">
                    {selectedOptId === activeQuestion.correctId ? (
                      <span className="text-emerald-800">
                        ถูกต้อง! +{10 + (activeQuestion.level === 3 ? 5 : 0)} คะแนน
                      </span>
                    ) : (
                      <span className="text-red-800">
                        คำตอบที่ถูกคือ:{' '}
                        {activeQuestion.opts.find((o) => o.id === activeQuestion.correctId)?.th}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="min-h-[42px] rounded-lg bg-gradient-to-r from-[#E11D48] to-[#B91C1C] px-5 py-2 text-sm font-bold text-white hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {currentIdx + 1 >= quizQuestions.length ? 'ดูผลคะแนน' : 'ข้อถัดไป'}
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className="relative overflow-hidden rounded-xl border border-amber-200 bg-white p-8 text-center">
              <ConfettiBurst active />
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-sm">
                <Trophy className="h-7 w-7" />
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-slate-900">ทบทวนครบทุกข้อแล้ว</h2>
              <p className="mt-1 text-sm font-semibold text-slate-600 tabular-nums">
                ตอบถูก {correctCount} จาก {quizQuestions.length} ข้อ · คะแนนรวม {score} คะแนน
              </p>
              <button
                type="button"
                onClick={() => handleRestart(quizTopic)}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-[#13294B] to-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>ฝึกซ้อมใหม่อีกครั้ง</span>
              </button>
            </section>
          )}
        </div>
      )}

      {subTab === 'bank' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopicFilter(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    topicFilter === t
                      ? 'bg-[#12243F] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาคำจีน พินอิน หรือความหมาย..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3 pr-3 w-12">ข้อ</th>
                  <th className="py-3 pr-4">ภาษาจีน</th>
                  <th className="py-3 pr-4">พินอิน</th>
                  <th className="py-3 pr-4">ความหมาย / คำตอบ</th>
                  <th className="py-3 pr-4">หมวดหมู่</th>
                  <th className="py-3 text-right">เสียง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {bankQuestions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      <BookOpen className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                      ไม่พบคำศัพท์ที่ตรงกับคำค้นหา
                    </td>
                  </tr>
                ) : (
                  bankQuestions.map((item) => {
                    const correctOpt = item.opts.find((o) => o.id === item.correctId);
                    return (
                      <tr key={item.id} className="hover:bg-amber-50/40">
                        <td className="py-3 pr-3 font-mono-tabular text-xs font-bold text-slate-500">
                          {item.id}
                        </td>
                        <td className="py-3 pr-4 text-base font-extrabold text-slate-900">
                          {item.speakText}
                        </td>
                        <td className="py-3 pr-4 font-medium text-indigo-800">{item.p}</td>
                        <td className="py-3 pr-4 font-semibold text-slate-800">
                          {correctOpt?.th === item.speakText ? item.q : correctOpt?.th}
                        </td>
                        <td
                          className="py-3 pr-4 text-xs font-bold whitespace-nowrap"
                          style={{ color: TOPIC_ACCENTS[item.topic] ?? '#475569' }}
                        >
                          {item.topic} · {LEVEL_LABELS[item.level]}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => speakChinese(item.speakText)}
                            aria-label={`ฟังเสียง ${item.speakText}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
