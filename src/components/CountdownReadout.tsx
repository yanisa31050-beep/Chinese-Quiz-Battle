import { useEffect, useRef, useState } from 'react';
import { playFeedbackTone } from '../utils/speech';

interface CountdownReadoutProps {
  endsAt: number | null;
  durationSec: number;
  clockOffsetMs: number;
  active: boolean;
  muted?: boolean;
  enableTicks?: boolean;
}

export function CountdownReadout({
  endsAt,
  durationSec,
  clockOffsetMs,
  active,
  muted = false,
  enableTicks = false,
}: CountdownReadoutProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (!endsAt || !active) return 0;
    return Math.max(0, endsAt - (Date.now() + clockOffsetMs));
  });

  const lastTickSecRef = useRef<number>(-1);

  useEffect(() => {
    lastTickSecRef.current = -1;
    if (!endsAt || !active) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      const serverNow = Date.now() + clockOffsetMs;
      setRemainingMs(Math.max(0, endsAt - serverNow));
    };

    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, [endsAt, clockOffsetMs, active]);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (remainingMs / (durationSec * 1000)) * 100)) : 0;
  const isUrgent = active && secondsLeft <= 5 && secondsLeft > 0;

  useEffect(() => {
    if (!enableTicks || !active || muted) return;
    if (secondsLeft > 0 && secondsLeft <= 5 && lastTickSecRef.current !== secondsLeft) {
      lastTickSecRef.current = secondsLeft;
      playFeedbackTone(secondsLeft <= 2 ? 'tickUrgent' : 'tick', muted);
    }
  }, [secondsLeft, active, enableTicks, muted]);

  return (
    <div className="w-full space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-xs font-semibold text-slate-500">
          {active ? 'เวลาที่เหลือ' : 'หมดเวลาตอบคำถาม'}
        </span>
        <span
          className={`font-mono-tabular text-lg font-bold ${
            isUrgent ? 'text-red-700' : active ? 'text-slate-900' : 'text-slate-500'
          }`}
        >
          {active ? `${secondsLeft} วินาที` : '0 วินาที'}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-200">
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${
            isUrgent ? 'bg-red-700' : active ? 'bg-amber-500' : 'bg-slate-400'
          }`}
          style={{ width: `${active ? pct : 0}%` }}
        />
      </div>
    </div>
  );
}
