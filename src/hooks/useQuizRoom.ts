import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomSnapshot, TeamId } from '../shared/quizData';

export type SessionRole = 'host' | 'student';

export interface StoredSession {
  role: SessionRole;
  code: string;
  hostToken?: string;
  playerId?: string;
  name?: string;
  team?: TeamId;
}

const SESSION_KEY = 'cqb_active_session_v1';

export function loadStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function useQuizRoom() {
  const [session, setSession] = useState<StoredSession | null>(() => loadStoredSession());
  const [roomState, setRoomState] = useState<RoomSnapshot | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef<StoredSession | null>(session);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalCloseRef = useRef(false);

  sessionRef.current = session;

  const sendMessage = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const connectSocket = useCallback((activeSession: StoredSession) => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      intentionalCloseRef.current = true;
      wsRef.current.close();
      wsRef.current = null;
    }

    intentionalCloseRef.current = false;
    setConnectionStatus((prev) => (prev === 'connected' ? 'reconnecting' : 'connecting'));

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnectionStatus('connected');
      setErrorMsg(null);
      if (activeSession.role === 'host') {
        ws.send(
          JSON.stringify({
            type: 'host:auth',
            code: activeSession.code,
            hostToken: activeSession.hostToken,
          })
        );
      } else {
        ws.send(
          JSON.stringify({
            type: 'student:join',
            code: activeSession.code,
            playerId: activeSession.playerId,
            name: activeSession.name,
            team: activeSession.team,
          })
        );
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as Record<string, unknown>;
        if (msg.type === 'room:state' && msg.state) {
          const snapshot = msg.state as RoomSnapshot;
          setClockOffsetMs(snapshot.serverTime - Date.now());
          setRoomState(snapshot);
          setErrorMsg(null);
        } else if (msg.type === 'student:joined') {
          const playerId = String(msg.playerId || '');
          const current = sessionRef.current;
          if (current && current.role === 'student' && playerId && current.playerId !== playerId) {
            const updated: StoredSession = { ...current, playerId };
            saveStoredSession(updated);
            setSession(updated);
          }
        } else if (msg.type === 'error') {
          const message = String(msg.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
          setErrorMsg(message);
          if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'UNAUTHORIZED') {
            saveStoredSession(null);
            setSession(null);
            setRoomState(null);
            intentionalCloseRef.current = true;
            ws.close();
          }
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (intentionalCloseRef.current) return;
      const latest = sessionRef.current;
      if (!latest) return;
      setConnectionStatus('reconnecting');
      reconnectTimerRef.current = setTimeout(() => {
        if (sessionRef.current) {
          connectSocket(sessionRef.current);
        }
      }, 1500);
    };
  }, []);

  useEffect(() => {
    if (session) {
      connectSocket(session);
    }
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        intentionalCloseRef.current = true;
        wsRef.current.close();
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const createRoom = useCallback(
    async (opts: {
      name: string;
      durationSec: number;
      questionCount: number;
      shuffleQuestions: boolean;
      teamNames?: Record<TeamId, string>;
    }) => {
      setErrorMsg(null);
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      });
      if (!res.ok) {
        throw new Error('ไม่สามารถสร้างห้องได้ กรุณาลองใหม่อีกครั้ง');
      }
      const data = (await res.json()) as { code: string; hostToken: string; name: string };
      const nextSession: StoredSession = {
        role: 'host',
        code: data.code,
        hostToken: data.hostToken,
      };
      saveStoredSession(nextSession);
      setSession(nextSession);
      connectSocket(nextSession);
      return data;
    },
    [connectSocket]
  );

  const joinRoom = useCallback(
    async (opts: { code: string; name: string; team: TeamId }) => {
      setErrorMsg(null);
      const cleanCode = opts.code.trim().toUpperCase();
      const cleanName = opts.name.trim();
      if (!cleanCode || !cleanName) {
        throw new Error('กรุณากรอกรหัสห้องและชื่อเล่นก่อนเข้าร่วม');
      }
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || 'ไม่พบห้องแข่งขันนี้ กรุณาตรวจสอบรหัสห้อง');
      }
      const nextSession: StoredSession = {
        role: 'student',
        code: cleanCode,
        name: cleanName,
        team: opts.team,
      };
      saveStoredSession(nextSession);
      setSession(nextSession);
      connectSocket(nextSession);
    },
    [connectSocket]
  );

  const leaveRoom = useCallback(() => {
    intentionalCloseRef.current = true;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    saveStoredSession(null);
    setSession(null);
    setRoomState(null);
    setConnectionStatus('idle');
    setErrorMsg(null);
  }, []);

  const startGame = useCallback(() => {
    if (!session || session.role !== 'host') return;
    sendMessage({ type: 'host:start', code: session.code, hostToken: session.hostToken });
  }, [session, sendMessage]);

  const revealAnswer = useCallback(() => {
    if (!session || session.role !== 'host') return;
    sendMessage({ type: 'host:reveal', code: session.code, hostToken: session.hostToken });
  }, [session, sendMessage]);

  const nextQuestion = useCallback(() => {
    if (!session || session.role !== 'host') return;
    sendMessage({ type: 'host:next', code: session.code, hostToken: session.hostToken });
  }, [session, sendMessage]);

  const resetGame = useCallback(() => {
    if (!session || session.role !== 'host') return;
    sendMessage({ type: 'host:reset', code: session.code, hostToken: session.hostToken });
  }, [session, sendMessage]);

  const renameTeam = useCallback(
    (team: TeamId, name: string) => {
      if (!session || session.role !== 'host') return;
      sendMessage({
        type: 'host:rename-team',
        code: session.code,
        hostToken: session.hostToken,
        team,
        name,
      });
    },
    [session, sendMessage]
  );

  const submitAnswer = useCallback(
    (slot: number) => {
      if (!session || session.role !== 'student') return;
      sendMessage({
        type: 'student:answer',
        code: session.code,
        playerId: session.playerId,
        slot,
      });
    },
    [session, sendMessage]
  );

  return {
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
    clearError: () => setErrorMsg(null),
  };
}
