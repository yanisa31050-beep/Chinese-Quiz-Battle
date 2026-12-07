import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  DEFAULT_TEAM_NAMES,
  QUESTIONS,
  type PlayerInfo,
  type PublicChoice,
  type PublicQuestion,
  type QuestionStats,
  type RoomSnapshot,
  type RoomStatus,
  type TeamId,
  type TeamStanding,
} from './src/shared/quizData.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface AnswerRecord {
  playerId: string;
  name: string;
  team: TeamId;
  slot: number;
  correct: boolean;
  points: number;
  answeredAt: number;
}

interface ActiveQuestionState {
  questionIndex: number;
  choices: PublicChoice[];
  correctSlot: number;
}

interface RoomState {
  code: string;
  name: string;
  hostToken: string;
  status: RoomStatus;
  durationSec: number;
  questionOrder: number[];
  currentIndex: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  activeQuestion: ActiveQuestionState | null;
  players: Map<string, PlayerInfo>;
  teamNames: Record<TeamId, string>;
  teamScores: Record<TeamId, number>;
  answers: Map<number, Map<string, AnswerRecord>>;
  timer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
  lastActivityAt: number;
}

interface SocketMeta {
  ws: WebSocket;
  roomCode: string | null;
  role: 'host' | 'student' | null;
  playerId: string | null;
  isAlive: boolean;
}

const rooms = new Map<string, RoomState>();
const socketMetas = new Map<WebSocket, SocketMeta>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialTeamScores(): Record<TeamId, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
}

function sanitizeTeamNames(input: unknown): Record<TeamId, string> {
  const result: Record<TeamId, string> = { ...DEFAULT_TEAM_NAMES };
  if (input && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    for (const tid of [1, 2, 3, 4, 5] as TeamId[]) {
      const val = obj[String(tid)];
      if (typeof val === 'string' && val.trim()) {
        result[tid] = val.trim().slice(0, 28);
      }
    }
  }
  return result;
}

function buildActiveQuestion(questionBankIndex: number): ActiveQuestionState {
  const q = QUESTIONS[questionBankIndex];
  const shuffledOpts = shuffleArray(q.opts);
  const choices: PublicChoice[] = shuffledOpts.map((opt, slot) => ({
    slot,
    id: opt.id,
    primaryText: opt.th,
    zhText: opt.zh,
    thText: opt.th,
  }));
  const correctSlot = choices.findIndex((c) => c.id === q.correctId);
  return {
    questionIndex: questionBankIndex,
    choices,
    correctSlot,
  };
}

function clearRoomTimer(room: RoomState): void {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
}

function buildSnapshot(room: RoomState, viewerPlayerId: string | null): RoomSnapshot {
  const players = Array.from(room.players.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.joinedAt - b.joinedAt;
  });

  const teams: TeamId[] = [1, 2, 3, 4, 5];
  const teamStandings: TeamStanding[] = teams.map((team) => {
    const members = players.filter((p) => p.team === team);
    const correctCount = members.reduce((sum, p) => sum + p.correctCount, 0);
    return {
      team,
      score: room.teamScores[team] || 0,
      memberCount: members.length,
      correctCount,
    };
  });

  let currentQuestion: PublicQuestion | null = null;
  let questionStats: QuestionStats | null = null;
  let myAnswer: RoomSnapshot['myAnswer'] = null;

  if (room.activeQuestion && room.currentIndex >= 0) {
    const q = QUESTIONS[room.activeQuestion.questionIndex];
    const showCorrect = room.status === 'reveal' || room.status === 'finished';

    currentQuestion = {
      index: room.currentIndex,
      total: room.questionOrder.length,
      q: q.q,
      p: q.p,
      speakText: q.speakText,
      topic: q.topic,
      level: q.level,
      choices: room.activeQuestion.choices,
      correctSlot: showCorrect ? room.activeQuestion.correctSlot : null,
    };

    const roundAnswers = room.answers.get(room.currentIndex);
    const choiceCounts: [number, number, number, number] = [0, 0, 0, 0];
    const answeredPlayerIds: string[] = [];
    let correctCount = 0;

    if (roundAnswers) {
      for (const ans of roundAnswers.values()) {
        answeredPlayerIds.push(ans.playerId);
        if (ans.slot >= 0 && ans.slot < 4) {
          choiceCounts[ans.slot] += 1;
        }
        if (ans.correct) {
          correctCount += 1;
        }
      }
      if (viewerPlayerId) {
        const mine = roundAnswers.get(viewerPlayerId);
        if (mine) {
          myAnswer = {
            slot: mine.slot,
            correct: mine.correct,
            points: mine.points,
          };
        }
      }
    }

    questionStats = {
      answeredPlayerIds,
      totalPlayers: players.length,
      choiceCounts,
      correctCount,
    };
  }

  return {
    code: room.code,
    name: room.name,
    status: room.status,
    durationSec: room.durationSec,
    currentIndex: room.currentIndex,
    totalQuestions: room.questionOrder.length,
    questionStartedAt: room.questionStartedAt,
    questionEndsAt: room.questionEndsAt,
    serverTime: Date.now(),
    players,
    teamNames: { ...room.teamNames },
    teamStandings,
    currentQuestion,
    questionStats,
    myAnswer,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomState): void {
  for (const meta of socketMetas.values()) {
    if (meta.roomCode === room.code && meta.ws.readyState === WebSocket.OPEN) {
      const snapshot = buildSnapshot(room, meta.role === 'student' ? meta.playerId : null);
      sendJson(meta.ws, { type: 'room:state', state: snapshot });
    }
  }
}

function startRound(room: RoomState, nextIdx: number): void {
  clearRoomTimer(room);
  room.lastActivityAt = Date.now();

  if (nextIdx >= room.questionOrder.length) {
    room.status = 'finished';
    room.questionStartedAt = null;
    room.questionEndsAt = null;
    broadcastRoom(room);
    return;
  }

  const bankIdx = room.questionOrder[nextIdx];
  room.currentIndex = nextIdx;
  room.status = 'question';
  room.activeQuestion = buildActiveQuestion(bankIdx);
  const now = Date.now();
  room.questionStartedAt = now;
  room.questionEndsAt = now + room.durationSec * 1000;

  if (!room.answers.has(nextIdx)) {
    room.answers.set(nextIdx, new Map());
  }

  room.timer = setTimeout(() => {
    if (room.status === 'question' && room.currentIndex === nextIdx) {
      room.status = 'reveal';
      room.lastActivityAt = Date.now();
      broadcastRoom(room);
    }
  }, room.durationSec * 1000);

  broadcastRoom(room);
}

// Cleanup inactive rooms older than 6 hours
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if (room.lastActivityAt < cutoff) {
      clearRoomTimer(room);
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000);

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.post('/api/rooms', (req, res) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const durationRaw = Number(req.body?.durationSec);
    const countRaw = Number(req.body?.questionCount);
    const shuffleQuestions = Boolean(req.body?.shuffleQuestions);

    const durationSec = [15, 20, 30].includes(durationRaw) ? durationRaw : 20;
    const questionCount =
      countRaw === 15 || countRaw === 30 ? Math.min(countRaw, QUESTIONS.length) : QUESTIONS.length;

    let indices = QUESTIONS.map((_, idx) => idx);
    if (shuffleQuestions) {
      indices = shuffleArray(indices);
    }
    const questionOrder = indices.slice(0, questionCount);

    const code = generateRoomCode();
    const hostToken = crypto.randomBytes(16).toString('hex');
    const now = Date.now();
    const teamNames = sanitizeTeamNames(req.body?.teamNames);

    const room: RoomState = {
      code,
      name: rawName || 'ทบทวนก่อนสอบกลางภาค',
      hostToken,
      status: 'lobby',
      durationSec,
      questionOrder,
      currentIndex: -1,
      questionStartedAt: null,
      questionEndsAt: null,
      activeQuestion: null,
      players: new Map(),
      teamNames,
      teamScores: createInitialTeamScores(),
      answers: new Map(),
      timer: null,
      createdAt: now,
      lastActivityAt: now,
    };

    rooms.set(code, room);
    res.status(201).json({ code, hostToken, name: room.name });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'ไม่พบห้องแข่งขันนี้ กรุณาตรวจสอบรหัสห้อง' });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      name: room.name,
      status: room.status,
      playerCount: room.players.size,
      teamNames: room.teamNames,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const meta: SocketMeta = {
      ws,
      roomCode: null,
      role: null,
      playerId: null,
      isAlive: true,
    };
    socketMetas.set(ws, meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', message: 'รูปแบบข้อมูลไม่ถูกต้อง' });
        return;
      }

      const type = String(msg.type || '');
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);

      if (!room) {
        sendJson(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: 'ไม่พบห้องแข่งขันนี้หรือห้องถูกปิดไปแล้ว' });
        return;
      }

      room.lastActivityAt = Date.now();

      if (type === 'host:auth') {
        const hostToken = String(msg.hostToken || '');
        if (hostToken !== room.hostToken) {
          sendJson(ws, { type: 'error', code: 'UNAUTHORIZED', message: 'สิทธิ์ผู้คุมเกมไม่ถูกต้อง' });
          return;
        }
        meta.roomCode = room.code;
        meta.role = 'host';
        meta.playerId = null;
        sendJson(ws, { type: 'room:state', state: buildSnapshot(room, null) });
        return;
      }

      if (type === 'student:join') {
        const name = String(msg.name || '').trim().slice(0, 28);
        const teamNum = Number(msg.team);
        const team = ([1, 2, 3, 4, 5].includes(teamNum) ? teamNum : 1) as TeamId;
        const requestedId = typeof msg.playerId === 'string' && msg.playerId.trim() ? msg.playerId.trim() : null;

        if (!name) {
          sendJson(ws, { type: 'error', message: 'กรุณากรอกชื่อเล่นก่อนเข้าร่วม' });
          return;
        }

        let playerId = requestedId && room.players.has(requestedId) ? requestedId : crypto.randomUUID();
        const existing = room.players.get(playerId);

        if (existing) {
          existing.name = name;
          existing.team = team;
          existing.connected = true;
        } else {
          room.players.set(playerId, {
            id: playerId,
            name,
            team,
            score: 0,
            correctCount: 0,
            streak: 0,
            connected: true,
            joinedAt: Date.now(),
          });
        }

        meta.roomCode = room.code;
        meta.role = 'student';
        meta.playerId = playerId;

        sendJson(ws, { type: 'student:joined', playerId, code: room.code });
        broadcastRoom(room);
        return;
      }

      if (type === 'host:start') {
        if (String(msg.hostToken || '') !== room.hostToken) {
          sendJson(ws, { type: 'error', message: 'สิทธิ์ผู้คุมเกมไม่ถูกต้อง' });
          return;
        }
        startRound(room, 0);
        return;
      }

      if (type === 'host:reveal') {
        if (String(msg.hostToken || '') !== room.hostToken) {
          sendJson(ws, { type: 'error', message: 'สิทธิ์ผู้คุมเกมไม่ถูกต้อง' });
          return;
        }
        if (room.status === 'question') {
          clearRoomTimer(room);
          room.status = 'reveal';
          broadcastRoom(room);
        }
        return;
      }

      if (type === 'host:next') {
        if (String(msg.hostToken || '') !== room.hostToken) {
          sendJson(ws, { type: 'error', message: 'สิทธิ์ผู้คุมเกมไม่ถูกต้อง' });
          return;
        }
        const nextIdx = room.currentIndex + 1;
        startRound(room, nextIdx);
        return;
      }

      if (type === 'host:reset') {
        if (String(msg.hostToken || '') !== room.hostToken) {
          sendJson(ws, { type: 'error', message: 'สิทธิ์ผู้คุมเกมไม่ถูกต้อง' });
          return;
        }
        clearRoomTimer(room);
        room.status = 'lobby';
        room.currentIndex = -1;
        room.questionStartedAt = null;
        room.questionEndsAt = null;
        room.activeQuestion = null;
        room.teamScores = createInitialTeamScores();
        room.answers.clear();
        for (const player of room.players.values()) {
          player.score = 0;
          player.correctCount = 0;
          player.streak = 0;
        }
        broadcastRoom(room);
        return;
      }

      if (type === 'host:rename-team') {
        if (String(msg.hostToken || '') !== room.hostToken) {
          sendJson(ws, { type: 'error', message: 'สิทธิ์ผู้คุมเกมไม่ถูกต้อง' });
          return;
        }
        const teamNum = Number(msg.team);
        if (![1, 2, 3, 4, 5].includes(teamNum)) return;
        const tid = teamNum as TeamId;
        const cleanName = typeof msg.name === 'string' ? msg.name.trim().slice(0, 28) : '';
        room.teamNames[tid] = cleanName || DEFAULT_TEAM_NAMES[tid];
        broadcastRoom(room);
        return;
      }

      if (type === 'student:answer') {
        const playerId = String(msg.playerId || meta.playerId || '');
        const slot = Number(msg.slot);
        const player = room.players.get(playerId);

        if (!player) {
          sendJson(ws, { type: 'error', message: 'ไม่พบข้อมูลผู้เล่นในห้องนี้' });
          return;
        }
        if (room.status !== 'question' || !room.activeQuestion || room.currentIndex < 0) {
          return;
        }
        if (room.questionEndsAt && Date.now() > room.questionEndsAt + 750) {
          return;
        }

        let roundAnswers = room.answers.get(room.currentIndex);
        if (!roundAnswers) {
          roundAnswers = new Map();
          room.answers.set(room.currentIndex, roundAnswers);
        }

        // Idempotent guard: only first submission counts
        if (roundAnswers.has(playerId)) {
          return;
        }

        const q = QUESTIONS[room.activeQuestion.questionIndex];
        const correct = slot === room.activeQuestion.correctSlot;
        const points = correct ? 10 + (q.level === 3 ? 5 : 0) : 0;

        roundAnswers.set(playerId, {
          playerId,
          name: player.name,
          team: player.team,
          slot,
          correct,
          points,
          answeredAt: Date.now(),
        });

        if (correct) {
          player.score += points;
          player.correctCount += 1;
          player.streak += 1;
          room.teamScores[player.team] = (room.teamScores[player.team] || 0) + points;
        } else {
          player.streak = 0;
        }

        broadcastRoom(room);
      }
    });

    ws.on('close', () => {
      const closing = socketMetas.get(ws);
      socketMetas.delete(ws);
      if (closing?.roomCode && closing.role === 'student' && closing.playerId) {
        const room = rooms.get(closing.roomCode);
        const player = room?.players.get(closing.playerId);
        if (room && player) {
          // Only mark offline if no other active socket belongs to this player
          const stillConnected = Array.from(socketMetas.values()).some(
            (m) => m.roomCode === room.code && m.playerId === closing.playerId && m.ws.readyState === WebSocket.OPEN
          );
          if (!stillConnected) {
            player.connected = false;
            broadcastRoom(room);
          }
        }
      }
    });
  });

  const pingInterval = setInterval(() => {
    for (const meta of socketMetas.values()) {
      if (!meta.isAlive) {
        meta.ws.terminate();
        continue;
      }
      meta.isAlive = false;
      meta.ws.ping();
    }
  }, 25000);

  wss.on('close', () => clearInterval(pingInterval));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chinese Quiz Battle server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
