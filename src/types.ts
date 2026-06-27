export interface ChibiConfig {
  gender: 'masculine' | 'feminine' | 'neutral';
  hat: 'none' | 'nerd-glasses' | 'graduation-cap' | 'headbands' | 'flower';
  top: 'hoodie' | 'tshirt' | 'sweater' | 'jacket';
  pants: 'jeans' | 'sweatpants' | 'shorts' | 'skirt';
  shoes: 'sneakers' | 'boots' | 'slippers';
  skinColor: string;
  hairColor: string;
  clothingColor: string;
}

export type ChibiExpression = 'idle' | 'typing' | 'concerned';

export interface Entry {
  id: string;
  title: string;
  content: string;
  mode: 'notepad' | 'markdown' | 'drawing';
  drawingData?: string; // base64 representation of canvas drawing
  createdAt: string;
  stressScore: number; // 0 to 100
  flagged: boolean; // true if high stress/burnout detected
}

export interface Insight {
  id: string;
  entryId: string;
  timestamp: string;
  summary: string;
  studyTips: string[];
  actionPlan: string[];
  isCritical: boolean; // if severe burnout detected
  addressMsg?: string; // custom empathy hook
}

export interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

export interface UserProfile {
  email: string;
  chibi: ChibiConfig;
  targetExam: string;
}

export interface MoodLog {
  id: string;
  date: string;
  moodScore: number;
  note: string;
  createdAt: string;
}

export interface StudyMaterial {
  id: string;
  name: string;
  fileType: string;
  dataUrl: string;
  createdAt: string;
}
