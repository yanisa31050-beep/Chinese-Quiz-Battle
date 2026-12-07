export type TeamId = 1 | 2 | 3 | 4 | 5;

export type RoomStatus = 'lobby' | 'question' | 'reveal' | 'finished';

export type QuestionLevel = 1 | 2 | 3;

export interface QuizOption {
  id: number;
  th: string;
  zh: string;
}

export interface QuizQuestion {
  id: number;
  q: string;
  p: string;
  speakText: string;
  topic: string;
  level: QuestionLevel;
  opts: QuizOption[];
  correctId: number;
}

export interface PublicChoice {
  slot: number;
  id: number;
  primaryText: string;
  zhText: string;
  thText: string;
}

export interface PublicQuestion {
  index: number;
  total: number;
  q: string;
  p: string;
  speakText: string;
  topic: string;
  level: QuestionLevel;
  choices: PublicChoice[];
  correctSlot: number | null;
}

export interface PlayerInfo {
  id: string;
  name: string;
  team: TeamId;
  score: number;
  correctCount: number;
  streak: number;
  connected: boolean;
  joinedAt: number;
}

export interface TeamStanding {
  team: TeamId;
  score: number;
  memberCount: number;
  correctCount: number;
}

export interface QuestionStats {
  answeredPlayerIds: string[];
  totalPlayers: number;
  choiceCounts: [number, number, number, number];
  correctCount: number;
}

export interface RoomSnapshot {
  code: string;
  name: string;
  status: RoomStatus;
  durationSec: number;
  currentIndex: number;
  totalQuestions: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  serverTime: number;
  players: PlayerInfo[];
  teamNames: Record<TeamId, string>;
  teamStandings: TeamStanding[];
  currentQuestion: PublicQuestion | null;
  questionStats: QuestionStats | null;
  myAnswer: {
    slot: number;
    correct: boolean;
    points: number;
  } | null;
}

export const DEFAULT_TEAM_NAMES: Record<TeamId, string> = {
  1: 'กลุ่ม 1 มังกรแดง',
  2: 'กลุ่ม 2 พยัคฆ์ฟ้า',
  3: 'กลุ่ม 3 หยกมรกต',
  4: 'กลุ่ม 4 กิเลนทอง',
  5: 'กลุ่ม 5 บัวม่วง',
};

export const TEAM_META: Record<
  TeamId,
  {
    label: string;
    mascotName: string;
    chineseNum: string;
    accent: string;
    gradient: string;
    softBg: string;
    border: string;
  }
> = {
  1: {
    label: 'กลุ่ม 1',
    mascotName: 'มังกรแดง',
    chineseNum: '一',
    accent: '#E11D48',
    gradient: 'linear-gradient(135deg, #E11D48, #FB7185)',
    softBg: '#FFF1F2',
    border: '#FECDD3',
  },
  2: {
    label: 'กลุ่ม 2',
    mascotName: 'พยัคฆ์ฟ้า',
    chineseNum: '二',
    accent: '#2563EB',
    gradient: 'linear-gradient(135deg, #2563EB, #60A5FA)',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
  },
  3: {
    label: 'กลุ่ม 3',
    mascotName: 'หยกมรกต',
    chineseNum: '三',
    accent: '#059669',
    gradient: 'linear-gradient(135deg, #059669, #34D399)',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
  },
  4: {
    label: 'กลุ่ม 4',
    mascotName: 'กิเลนทอง',
    chineseNum: '四',
    accent: '#D97706',
    gradient: 'linear-gradient(135deg, #D97706, #FBBF24)',
    softBg: '#FFFBEB',
    border: '#FDE68A',
  },
  5: {
    label: 'กลุ่ม 5',
    mascotName: 'บัวม่วง',
    chineseNum: '五',
    accent: '#7C3AED',
    gradient: 'linear-gradient(135deg, #7C3AED, #A78BFA)',
    softBg: '#F5F3FF',
    border: '#DDD6FE',
  },
};

export const LEVEL_LABELS: Record<QuestionLevel, string> = {
  1: 'ระดับเริ่มต้น',
  2: 'ระดับปานกลาง',
  3: 'ระดับท้าทาย',
};

export function getTierByScore(score: number): string {
  if (score >= 100) return 'เซียนภาษาจีน';
  if (score >= 40) return 'ผู้ท้าชิง';
  return 'ผู้เริ่มต้น';
}

interface RawQuestion {
  q: string;
  p: string;
  speakText?: string;
  topic: string;
  opts: [string, string][];
  a: number;
  l: QuestionLevel;
}

const RAW_QUESTIONS: RawQuestion[] = [
  { q: '看', p: 'kàn', topic: 'สื่อบันเทิง', opts: [['ดู', '看'], ['ฟัง', '听'], ['เขียน', '写'], ['พูด', '说']], a: 0, l: 1 },
  { q: '电视', p: 'diànshì', topic: 'สื่อบันเทิง', opts: [['โทรทัศน์', '电视'], ['ภาพยนตร์', '电影'], ['เพลง', '音乐'], ['หนังสือ', '书']], a: 0, l: 1 },
  { q: '我天天看电视。', p: 'Wǒ tiāntiān kàn diànshì.', topic: 'สื่อบันเทิง', opts: [['ฉันดูโทรทัศน์ทุกวัน', '我天天看电视。'], ['ฉันดูหนังทุกวัน', '我天天看电影。'], ['ฉันฟังเพลงทุกวัน', '我天天听音乐。'], ['ฉันอ่านหนังสือทุกวัน', '我天天看书。']], a: 0, l: 1 },
  { q: '电影', p: 'diànyǐng', topic: 'สื่อบันเทิง', opts: [['ภาพยนตร์', '电影'], ['รายการ', '节目'], ['สถานีรถไฟ', '火车站'], ['โรงแรม', '饭店']], a: 0, l: 1 },
  { q: '天天', p: 'tiāntiān', topic: 'สื่อบันเทิง', opts: [['ทุกวัน', '天天'], ['วันนี้', '今天'], ['พรุ่งนี้', '明天'], ['เมื่อวาน', '昨天']], a: 0, l: 1 },
  { q: '好看', p: 'hǎokàn', topic: 'สื่อบันเทิง', opts: [['ดูดี / สนุกน่าดู', '好看'], ['ไม่อยากดู', '不想看'], ['ทุกวัน', '天天'], ['อยู่ที่ไหน', '在哪儿']], a: 0, l: 1 },
  { q: '节目', p: 'jiémù', topic: 'สื่อบันเทิง', opts: [['รายการ', '节目'], ['ภาพยนตร์', '电影'], ['โทรทัศน์', '电视'], ['เครื่องบิน', '飞机']], a: 0, l: 1 },
  { q: '我不想看电影。', p: 'Wǒ bù xiǎng kàn diànyǐng.', topic: 'สื่อบันเทิง', opts: [['ฉันไม่อยากดูหนัง', '我不想看电影。'], ['ฉันอยากดูหนัง', '我想看电影。'], ['ฉันดูโทรทัศน์ทุกวัน', '我天天看电视。'], ['รายการโทรทัศน์สนุก', '电视节目好看。']], a: 0, l: 1 },
  { q: '今天的电视节目好看吗？', p: 'Jīntiān de diànshì jiémù hǎokàn ma?', topic: 'สื่อบันเทิง', opts: [['วันนี้รายการโทรทัศน์สนุกไหม', '今天的电视节目好看吗？'], ['คุณดูโทรทัศน์ทุกวันไหม', '你天天看电视吗？'], ['วันนี้คุณดูหนังไหม', '今天你看电影吗？'], ['ฉันไม่อยากดูรายการ', '我不想看节目。']], a: 0, l: 2 },
  { q: 'เลือกประโยคที่มีความหมายว่า “รายการโทรทัศน์สนุกมาก”', p: 'Diànshì jiémù hěn hǎokàn.', speakText: '电视节目很好看。', topic: 'สื่อบันเทิง', opts: [['电视节目很好看。', '电视节目很好看。'], ['我天天听音乐。', '我天天听音乐。'], ['这是火车站。', '这是火车站。'], ['我不想看电影。', '我不想看电影。']], a: 0, l: 2 },
  { q: '火车', p: 'huǒchē', topic: 'สถานที่และการเดินทาง', opts: [['รถไฟ', '火车'], ['เครื่องบิน', '飞机'], ['รถยนต์', '汽车'], ['เรือ', '船']], a: 0, l: 1 },
  { q: '火车站', p: 'huǒchēzhàn', topic: 'สถานที่และการเดินทาง', opts: [['สถานีรถไฟ', '火车站'], ['สนามบิน', '飞机场'], ['โรงภาพยนตร์', '电影院'], ['โรงแรม', '饭店']], a: 0, l: 1 },
  { q: '飞机', p: 'fēijī', topic: 'สถานที่และการเดินทาง', opts: [['เครื่องบิน', '飞机'], ['รถไฟ', '火车'], ['สถานีรถไฟ', '火车站'], ['จัตุรัส', '广场']], a: 0, l: 1 },
  { q: '飞机场', p: 'fēijīchǎng', topic: 'สถานที่และการเดินทาง', opts: [['สนามบิน', '飞机场'], ['สถานีรถไฟ', '火车站'], ['โรงแรม', '饭店'], ['โรงภาพยนตร์', '电影院']], a: 0, l: 1 },
  { q: '电影院', p: 'diànyǐngyuàn', topic: 'สถานที่และการเดินทาง', opts: [['โรงภาพยนตร์', '电影院'], ['สถานีรถไฟ', '火车站'], ['สนามบิน', '飞机场'], ['โรงแรม', '饭店']], a: 0, l: 1 },
  { q: '饭店', p: 'fàndiàn', topic: 'สถานที่และการเดินทาง', opts: [['โรงแรม', '饭店'], ['สนามบิน', '飞机场'], ['รถไฟ', '火车'], ['โทรทัศน์', '电视']], a: 0, l: 1 },
  { q: '天安门广场', p: 'Tiān’ānmén Guǎngchǎng', topic: 'สถานที่และการเดินทาง', opts: [['จัตุรัสเทียนอันเหมิน', '天安门广场'], ['สถานีรถไฟ', '火车站'], ['สนามบิน', '飞机场'], ['โรงภาพยนตร์', '电影院']], a: 0, l: 2 },
  { q: '这是火车站。', p: 'Zhè shì huǒchēzhàn.', topic: 'สถานที่และการเดินทาง', opts: [['นี่คือสถานีรถไฟ', '这是火车站。'], ['นั่นคือสนามบิน', '那是飞机场。'], ['นี่คือโรงแรม', '这是饭店。'], ['ฉันอยู่ที่สถานีรถไฟ', '我在火车站。']], a: 0, l: 2 },
  { q: '你在哪儿？', p: 'Nǐ zài nǎr?', topic: 'สถานที่และการเดินทาง', opts: [['คุณอยู่ที่ไหน', '你在哪儿？'], ['คุณไปที่ไหน', '你去哪儿？'], ['นี่คือที่ไหน', '这是什么地方？'], ['คุณดูอะไร', '你看什么？']], a: 0, l: 2 },
  { q: '我在火车站。', p: 'Wǒ zài huǒchēzhàn.', topic: 'สถานที่และการเดินทาง', opts: [['ฉันอยู่ที่สถานีรถไฟ', '我在火车站。'], ['ฉันอยู่ที่สนามบิน', '我在飞机场。'], ['ฉันอยู่ที่โรงแรม', '我在饭店。'], ['ฉันไปโรงภาพยนตร์', '我去电影院。']], a: 0, l: 2 },
  { q: '看书', p: 'kànshū', topic: 'งานอดิเรก', opts: [['อ่านหนังสือ', '看书'], ['ดูหนัง', '看电影'], ['ฟังเพลง', '听音乐'], ['ร้องเพลง', '唱歌']], a: 0, l: 1 },
  { q: '听音乐', p: 'tīng yīnyuè', topic: 'งานอดิเรก', opts: [['ฟังเพลง', '听音乐'], ['ร้องเพลง', '唱歌'], ['เต้นรำ', '跳舞'], ['วาดรูป', '画画儿']], a: 0, l: 1 },
  { q: '玩游戏', p: 'wán yóuxì', topic: 'งานอดิเรก', opts: [['เล่นเกม', '玩游戏'], ['เล่นอินเทอร์เน็ต', '上网'], ['อ่านหนังสือ', '看书'], ['ว่ายน้ำ', '游泳']], a: 0, l: 1 },
  { q: '画画儿', p: 'huà huàr', topic: 'งานอดิเรก', opts: [['วาดรูป', '画画儿'], ['เต้นรำ', '跳舞'], ['ว่ายน้ำ', '游泳'], ['ร้องเพลง', '唱歌']], a: 0, l: 2 },
  { q: '游泳', p: 'yóuyǒng', topic: 'งานอดิเรก', opts: [['ว่ายน้ำ', '游泳'], ['เต้นรำ', '跳舞'], ['เล่นเกม', '玩游戏'], ['ฟังเพลง', '听音乐']], a: 0, l: 2 },
  { q: '我喜欢唱歌。', p: 'Wǒ xǐhuan chànggē.', topic: 'งานอดิเรก', opts: [['ฉันชอบร้องเพลง', '我喜欢唱歌。'], ['ฉันชอบอ่านหนังสือ', '我喜欢看书。'], ['ฉันชอบว่ายน้ำ', '我喜欢游泳。'], ['ฉันชอบวาดรูป', '我喜欢画画儿。']], a: 0, l: 2 },
  { q: '“ฉันชอบเต้นรำ”', p: 'Wǒ xǐhuan tiàowǔ.', speakText: '我喜欢跳舞。', topic: 'งานอดิเรก', opts: [['我喜欢跳舞。', '我喜欢跳舞。'], ['我喜欢游泳。', '我喜欢游泳。'], ['我喜欢上网。', '我喜欢上网。'], ['我喜欢看书。', '我喜欢看书。']], a: 0, l: 2 },
  { q: '“เล่นอินเทอร์เน็ต”', p: 'shàngwǎng', speakText: '上网', topic: 'งานอดิเรก', opts: [['上网', '上网'], ['玩游戏', '玩游戏'], ['看电影', '看电影'], ['听音乐', '听音乐']], a: 0, l: 2 },
  { q: '你喜欢做什么？', p: 'Nǐ xǐhuan zuò shénme?', topic: 'งานอดิเรก', opts: [['คุณชอบทำอะไร', '你喜欢做什么？'], ['คุณอยู่ที่ไหน', '你在哪儿？'], ['นี่คือสถานีรถไฟใช่ไหม', '这是火车站吗？'], ['รายการโทรทัศน์สนุกไหม', '电视节目好看吗？']], a: 0, l: 3 },
  { q: 'เลือกประโยคที่ถูกต้อง: “ฉันอยู่ที่สนามบินและชอบฟังเพลง”', p: 'Wǒ zài fēijīchǎng, yě xǐhuan tīng yīnyuè.', speakText: '我在飞机场，也喜欢听音乐。', topic: 'งานอดิเรก', opts: [['我在飞机场，也喜欢听音乐。', '我在飞机场，也喜欢听音乐。'], ['我在火车站，也喜欢唱歌。', '我在火车站，也喜欢唱歌。'], ['我在饭店，也喜欢看电视。', '我在饭店，也喜欢看电视。'], ['我在电影院，也喜欢游泳。', '我在电影院，也喜欢游泳。']], a: 0, l: 3 },
];

export const QUESTIONS: QuizQuestion[] = RAW_QUESTIONS.map((item, idx) => ({
  id: idx + 1,
  q: item.q,
  p: item.p,
  speakText: item.speakText ?? item.q,
  topic: item.topic,
  level: item.l,
  opts: item.opts.map(([th, zh], optIdx) => ({
    id: optIdx,
    th,
    zh,
  })),
  correctId: item.a,
}));
