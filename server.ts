import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { db } from './src/db/index.ts';
import { users, entries, insights, messages as messagesTable, moodLogs, studyMaterials } from './src/db/schema.ts';
import { eq, desc } from 'drizzle-orm';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser, updateUserProfile } from './src/db/users.ts';

dotenv.config();

const app = express();
const PORT = 3000;

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- Cloud SQL & Firebase Auth API Endpoints ---

// 1. Sync Firebase User to PostgreSQL User table
app.post('/api/users/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const user = await getOrCreateUser(firebaseUser.uid, firebaseUser.email || '');
    
    const currentTimestamp = new Date().toISOString();
    const currentDay = currentTimestamp.split('T')[0];
    let showMoodLog = false;
    
    if (!user.lastLoginAt) {
      showMoodLog = true;
    } else {
      const prevDay = user.lastLoginAt.split('T')[0];
      if (prevDay !== currentDay) {
        showMoodLog = true;
      }
    }

    // Update lastLoginAt to the current timestamp in background or inline
    await db.update(users).set({ lastLoginAt: currentTimestamp }).where(eq(users.id, user.id));

    res.json({ success: true, user, showMoodLog });
  } catch (error: any) {
    console.error('Error syncing user:', error);
    res.status(500).json({ error: error.message });
  }
});

// 2. Update customized Chibi details & Target Exam settings
app.post('/api/users/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const updatedUser = await updateUserProfile(firebaseUser.uid, { ...req.body, onboardingCompleted: true });
    res.json({ success: true, user: updatedUser });
  } catch (error: any) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Fetch all entries for authenticated user
app.get('/api/entries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    const userEntries = await db.select().from(entries).where(eq(entries.userId, dbUser.id)).orderBy(desc(entries.createdAt));
    res.json(userEntries);
  } catch (error: any) {
    console.error('Error fetching entries:', error);
    res.status(500).json({ error: error.message });
  }
});

// 4. Create or update a study log entry
app.post('/api/entries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    const { id, title, content, mode, drawingData, stressScore, flagged, createdAt } = req.body;

    const result = await db.insert(entries)
      .values({
        id,
        userId: dbUser.id,
        title: title || 'Untitled Log',
        content: content || '',
        mode: mode || 'notepad',
        drawingData: drawingData || null,
        stressScore: stressScore !== undefined ? stressScore : 30,
        flagged: flagged !== undefined ? flagged : false,
        createdAt: createdAt || new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: entries.id,
        set: {
          title: title || 'Untitled Log',
          content: content || '',
          mode: mode || 'notepad',
          drawingData: drawingData || null,
          stressScore: stressScore !== undefined ? stressScore : 30,
          flagged: flagged !== undefined ? flagged : false,
        },
      })
      .returning();

    res.json(result[0]);
  } catch (error: any) {
    console.error('Error saving entry:', error);
    res.status(500).json({ error: error.message });
  }
});

// 5. Delete an entry
app.delete('/api/entries/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    await db.delete(entries).where(eq(entries.id, req.params.id));
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting entry:', error);
    res.status(500).json({ error: error.message });
  }
});

// 6. Fetch insights associated with user's study sessions
app.get('/api/insights', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    const results = await db.select({
      id: insights.id,
      entryId: insights.entryId,
      timestamp: insights.timestamp,
      summary: insights.summary,
      studyTips: insights.studyTips,
      actionPlan: insights.actionPlan,
      isCritical: insights.isCritical,
      addressMsg: insights.addressMsg,
    })
    .from(insights)
    .innerJoin(entries, eq(insights.entryId, entries.id))
    .where(eq(entries.userId, dbUser.id));

    res.json(results);
  } catch (error: any) {
    console.error('Error fetching insights:', error);
    res.status(500).json({ error: error.message });
  }
});

// 7. Save a generated study/stress insight
app.post('/api/insights', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id, entryId, timestamp, summary, studyTips, actionPlan, isCritical, addressMsg } = req.body;
    const result = await db.insert(insights)
      .values({
        id,
        entryId,
        timestamp: timestamp || new Date().toISOString(),
        summary: summary || '',
        studyTips: studyTips || [],
        actionPlan: actionPlan || [],
        isCritical: isCritical !== undefined ? isCritical : false,
        addressMsg: addressMsg || null,
      })
      .onConflictDoUpdate({
        target: insights.id,
        set: {
          summary: summary || '',
          studyTips: studyTips || [],
          actionPlan: actionPlan || [],
          isCritical: isCritical !== undefined ? isCritical : false,
          addressMsg: addressMsg || null,
        }
      })
      .returning();

    res.json(result[0]);
  } catch (error: any) {
    console.error('Error saving insight:', error);
    res.status(500).json({ error: error.message });
  }
});

// 8. Fetch active chat logs for the user
app.get('/api/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    const userMessages = await db.select().from(messagesTable).where(eq(messagesTable.userId, dbUser.id)).orderBy(desc(messagesTable.timestamp));
    res.json(userMessages.reverse());
  } catch (error: any) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: error.message });
  }
});

// 9. Save a new message (either user query or AI response)
app.post('/api/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    const { id, sender, text, timestamp } = req.body;
    const result = await db.insert(messagesTable)
      .values({
        id,
        userId: dbUser.id,
        sender,
        text,
        timestamp: timestamp || new Date().toISOString(),
      })
      .returning();

    res.json(result[0]);
  } catch (error: any) {
    console.error('Error saving message:', error);
    res.status(500).json({ error: error.message });
  }
});

// 10. Reset/clear all messages for the user
app.delete('/api/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User profile not found in database.' });

    await db.delete(messagesTable).where(eq(messagesTable.userId, dbUser.id));
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting messages:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- 11. Exam Validation & Gen AI Loop ---
app.post('/api/validate-exam', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { exam } = req.body;
    if (!exam || exam.trim() === '') {
      return res.status(400).json({ error: 'Exam name is required.' });
    }

    const trimmedExam = exam.trim();
    const standardExams = ['NEET', 'JEE', 'CUET', 'CAT', 'GATE', 'UPSC'];
    if (standardExams.includes(trimmedExam)) {
      return res.json({ recognized: true, subjects: [] });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.json({ recognized: true, subjects: ['General Study'] });
    }

    const prompt = `You are an academic exam validator. The student typed a custom exam name: "${trimmedExam}". Is this a real, valid exam (either in India or globally, e.g. SAT, ACT, AP, Gaokao, MCAT, GRE, GATE, CBSE, ICSE, regional boards, etc.)? Answer in a strict JSON format with fields:
    {
      "recognized": boolean,
      "subjects": string[] (empty if unrecognized)
    }`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recognized: { type: Type.BOOLEAN },
            subjects: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["recognized", "subjects"]
        }
      }
    });

    const resultText = response.text || '';
    const data = JSON.parse(resultText.trim());
    res.json(data);
  } catch (error: any) {
    console.error('Error validating exam:', error);
    res.json({ recognized: true, subjects: [] });
  }
});

app.post('/api/process-exam-details', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { exam, details } = req.body;
    const ai = getGeminiClient();
    if (!ai) {
      return res.json({ success: true, subjects: ['General Study'] });
    }

    const prompt = `The student is preparing for a custom exam: "${exam}". They explained it covers: "${details}". Please analyze this explanation and list 3-5 key subjects or areas of focus for this exam as a JSON array of strings. Answer in strict JSON format:
    {
      "subjects": string[]
    }`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subjects: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["subjects"]
        }
      }
    });

    const resultText = response.text || '';
    const data = JSON.parse(resultText.trim());
    res.json({ success: true, subjects: data.subjects || [] });
  } catch (error: any) {
    console.error('Error processing exam details:', error);
    res.json({ success: true, subjects: [] });
  }
});

// --- 12. Daily Mood Logging Endpoints ---
app.get('/api/mood-logs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User not found.' });

    const logs = await db.select().from(moodLogs).where(eq(moodLogs.userId, dbUser.id)).orderBy(desc(moodLogs.createdAt));
    res.json(logs);
  } catch (error: any) {
    console.error('Error fetching mood logs:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/mood-logs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User not found.' });

    const { id, date, moodScore, note } = req.body;
    const result = await db.insert(moodLogs)
      .values({
        id: id || Math.random().toString(36).substring(7),
        userId: dbUser.id,
        date: date || new Date().toISOString().split('T')[0],
        moodScore: moodScore !== undefined ? moodScore : 50,
        note: note || '',
        createdAt: new Date().toISOString()
      })
      .returning();

    res.json(result[0]);
  } catch (error: any) {
    console.error('Error saving mood log:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- 13. Study Materials Endpoints ---
app.get('/api/study-materials', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User not found.' });

    const materials = await db.select().from(studyMaterials).where(eq(studyMaterials.userId, dbUser.id)).orderBy(desc(studyMaterials.createdAt));
    res.json(materials);
  } catch (error: any) {
    console.error('Error fetching study materials:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/study-materials', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User not found.' });

    let name = req.body.name;
    let fileType = req.body.fileType || 'pdf';
    let dataUrl = req.body.dataUrl || '';

    if (req.file) {
      name = name || req.file.originalname;
      const isPdf = req.file.mimetype.includes('pdf');
      fileType = isPdf ? 'pdf' : 'image';
      dataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    }

    if (!dataUrl) {
      return res.status(400).json({ error: 'No file data or upload file found.' });
    }

    // Generate AI Summary using Gemini API
    const ai = getGeminiClient();
    let summaryText = '';
    
    if (ai) {
      try {
        const matches = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
          const mimeType = matches[1];
          const base64Data = matches[2];
          
          const response = await ai.models.generateContent({
            model: 'gemini-3.5-flash',
            contents: [
              {
                inlineData: {
                  mimeType: mimeType,
                  data: base64Data
                }
              },
              'You are StudyBuddy, a warm, reassuring, and empathetic desk companion. Summarize this study material. Break it down into clear, understandable, and completely non-overwhelming bullet points of core concepts. End with a sweet, supportive word of encouragement for their exam preparation, beta.'
            ]
          });
          summaryText = response.text || '';
        } else {
          summaryText = 'Could not read document contents for AI summarization.';
        }
      } catch (err: any) {
        console.error('Gemini summarization failed:', err);
        summaryText = `I have stored your material safely, beta, but I had some trouble reading its content. (${err.message || 'Gemini error'}). You can still ask me questions about it in chat!`;
      }
    } else {
      summaryText = 'Your study material was successfully uploaded, beta! (Configure GEMINI_API_KEY in secrets to enable automatic AI summaries and concept breakdowns).';
    }

    const materialId = req.body.id || Math.random().toString(36).substring(7);
    const result = await db.insert(studyMaterials)
      .values({
        id: materialId,
        userId: dbUser.id,
        name: name || 'Untitled Material',
        fileType: fileType,
        dataUrl: dataUrl,
        summary: summaryText,
        createdAt: new Date().toISOString()
      })
      .returning();

    res.json(result[0]);
  } catch (error: any) {
    console.error('Error saving study material:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/study-materials/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (!dbUser) return res.status(404).json({ error: 'User not found.' });

    await db.delete(studyMaterials).where(eq(studyMaterials.id, req.params.id));
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting study material:', error);
    res.status(500).json({ error: error.message });
  }
});

// Helper to check if a valid Gemini API key is configured
const getGeminiClient = () => {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Local Rule-Based Empathy & Scoring Engine (Fallback)
const analyzeLocalText = (title: string, content: string, exam: string) => {
  const text = `${title} ${content}`.toLowerCase();
  
  // High stress keywords
  const severeStressKeywords = [
    'die', 'kill', 'suicide', 'give up', 'depressed', 'worthless', 'hopeless', 
    'hate myself', 'crying all day', 'cannot take this anymore', 'end my life', 'breakdown'
  ];
  
  const highStressKeywords = [
    'fail', 'failing', 'burnout', 'exhausted', 'tired', 'depressing', 'stressed', 
    'anxious', 'scared', 'crying', 'cry', 'hopeless', 'parents pressure', 'society', 
    'mock test', 'test score', 'underprepared', 'backlog', ' Kota', 'Allen', 'coaching', 
    'pressure', 'ranking', 'percentile'
  ];

  const mediumStressKeywords = [
    'syllabus', 'revision', 'physics', 'chemistry', 'biology', 'maths', 
    'organic', 'inorganic', 'schedule', 'time table', 'mock', 'marks', 
    'rank', 'parents', 'expectation', 'selection', 'crash course'
  ];

  let stressScore = 30; // base score
  let flagged = false;

  // Keyword scoring
  for (const kw of severeStressKeywords) {
    if (text.includes(kw)) {
      stressScore += 35;
      flagged = true;
    }
  }

  for (const kw of highStressKeywords) {
    if (text.includes(kw)) {
      stressScore += 15;
    }
  }

  for (const kw of mediumStressKeywords) {
    if (text.includes(kw)) {
      stressScore += 5;
    }
  }

  // Bound stress score
  stressScore = Math.min(Math.max(stressScore + Math.floor(Math.random() * 10), 10), 98);
  if (stressScore >= 75) {
    flagged = true;
  }

  // Create tailored feedback based on matched topics
  let summary = "You're doing your best. It's okay to feel overwhelmed with exam prep.";
  let studyTips = [
    "Prioritize High-Weightage Chapters: Focus on topics like Modern Physics, Coordination Compounds, or Ecology first.",
    "Do 3 Years' PYQs (Previous Years Questions): It gives a highly realistic feel of the paper with minimum time investment.",
    "Pomodoro Revision Hack: Study for 25 minutes, then take a hard 5-minute break away from your study desk."
  ];

  let actionPlan = [
    "Drink a tall glass of cool water and stretch your neck and shoulders.",
    "Write down just ONE minor topic you will finish today, and ignore the rest of the syllabus for now.",
    "Take 5 deep breaths: Inhale for 4s, hold for 4s, exhale for 6s."
  ];

  let addressMsg = "";

  if (text.includes('physics')) {
    summary = "Physics can feel heavily intimidating due to derivations and numericals. Don't worry, beta.";
    studyTips = [
      "Formula Sheet Mastery: Write down all key formulas of Mechanics and Electrodynamics on a single sheet.",
      "Solve Level-1 questions first before jumping into high-level multi-step numericals."
    ];
  } else if (text.includes('mock') || text.includes('score') || text.includes('mark')) {
    summary = "Mock tests are just diagnostics, not your actual JEE/NEET results. Do not let these numbers define you.";
    studyTips = [
      "Analyze Mock Mistakes: Maintain an 'Error Logbook'. Write down every silly calculation mistake.",
      "Topic-wise focus: Instead of giving full syllabus mocks, practice 30-minute chapterwise quizzes."
    ];
    actionPlan = [
      "Close your test paper. Do not look at the key for the next 2 hours. Go talk to someone.",
      "Accept that a mock score drop is a standard part of the prep curve, not a failure indicator."
    ];
  } else if (text.includes('backlog') || text.includes('syllabus')) {
    summary = "Backlogs feel like a mountain, but trying to clear everything at once is what causes burnout.";
    studyTips = [
      "The 80/20 Rule: 80% of marks come from 20% of chapters. Find those chapters first.",
      "Daily Backlog Hour: Set aside exactly 1 hour daily for backlog, and use the rest of the day for current syllabus."
    ];
  }

  if (flagged) {
    addressMsg = `Hey, I read your journal entry. It sounds like the pressure of ${exam} is getting incredibly heavy, and you're feeling extremely exhausted or down. Please remember that your selection or marks do not define your worth. Let's talk about it, beta - I am here for you.`;
    summary = `CRITICAL STRESS ALERT: You are pushing yourself to a severe burnout point. Your well-being is infinitely more valuable than any rank.`;
    actionPlan.unshift("CRITICAL STEP: Immediately close your books, turn off your screen, and let me talk to you in the Chat panel.");
  }

  return {
    stressScore,
    flagged,
    summary,
    studyTips,
    actionPlan,
    addressMsg
  };
};

// Route 1: Analyze Journal Text (Passive Observer)
app.post('/api/analyze-journal', async (req, res) => {
  const { title, content, exam } = req.body;

  if (!content || content.trim() === '') {
    return res.json({
      stressScore: 0,
      flagged: false,
      summary: "Journal is empty. Start typing to get real-time AI calming support.",
      studyTips: [],
      actionPlan: []
    });
  }

  const ai = getGeminiClient();

  if (!ai) {
    // Run local rule-based engine
    const localResult = analyzeLocalText(title || '', content, exam || 'JEE');
    return res.json({ ...localResult, engine: 'local' });
  }

  try {
    const prompt = `
      You are an expert, highly empathetic student counselor specializing in coaching Indian students under intense pressure for competitive exams like NEET and JEE.
      Analyze this student's journal entry. 

      STRICT DIRECTIVE: Determine:
      1. A stress/burnout score between 0 and 100.
      2. If the text expresses severe despair, giving up, burnout, or critical stress requiring chat intervention (flagged as true/false).
      3. A comforting, highly supportive 1-2 sentence summary addressing their state.
      4. 2 to 3 tailored, realistic exam study tips (Pomodoro revision, dealing with backlog, formula revision, error logs).
      5. 2 to 3 small, highly actionable calming steps (drink water, take a stroll, stretch, write down a single priority).
      6. A "soft empathy message" in the first person if they are flagged (e.g. "I can hear how much mock tests are stressing you out... let's talk about it beta."). Leave empty if flagged is false.

      Student Context:
      Target Exam: ${exam || 'JEE'}
      Journal Title: "${title || 'Untitled'}"
      Journal Content: "${content}"

      Return your output in strict JSON format matching this schema exactly.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            stressScore: { type: Type.INTEGER, description: 'Score from 0 to 100 representing student stress' },
            flagged: { type: Type.BOOLEAN, description: 'True if student indicates critical burnout/depression' },
            summary: { type: Type.STRING, description: 'Comforting, brief feedback sentence' },
            studyTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 study suggestions tailored for competitive exams like JEE/NEET'
            },
            actionPlan: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 actionable physiological or mental calming tasks'
            },
            addressMsg: {
              type: Type.STRING,
              description: 'If flagged, a warm first-person empathy hook to invite the student to chat (e.g. "Let\'s talk, beta..."). If not flagged, blank.'
            }
          },
          required: ['stressScore', 'flagged', 'summary', 'studyTips', 'actionPlan', 'addressMsg']
        }
      }
    });

    const parsedData = JSON.parse(response.text || '{}');
    return res.json({ ...parsedData, engine: 'gemini' });
  } catch (error) {
    console.error("Gemini Journal Analysis Error:", error);
    // Fallback to local analyzer on API error
    const localResult = analyzeLocalText(title || '', content, exam || 'JEE');
    return res.json({ ...localResult, engine: 'fallback-on-error' });
  }
});

// Route 2: Chat Support (Active Supporter)
app.post('/api/chat', requireAuth, async (req: AuthRequest, res) => {
  const { messages, chibi, exam, entryContext } = req.body;

  if (!messages || messages.length === 0) {
    return res.status(400).json({ error: 'Messages are required' });
  }

  const ai = getGeminiClient();

  // Fetch student's latest daily mood log for context if authenticated
  let latestMoodLogText = "";
  try {
    const firebaseUser = req.user!;
    const dbUsers = await db.select().from(users).where(eq(users.uid, firebaseUser.uid)).limit(1);
    const dbUser = dbUsers[0];
    if (dbUser) {
      const logs = await db.select().from(moodLogs).where(eq(moodLogs.userId, dbUser.id)).orderBy(desc(moodLogs.createdAt)).limit(1);
      if (logs.length > 0) {
        latestMoodLogText = `Latest logged mood: Score ${logs[0].moodScore}/100, Note: "${logs[0].note}"`;
      }
    }
  } catch (err) {
    console.warn("Failed to fetch latest mood log for chat context:", err);
  }

  // If no Gemini client, run a helpful interactive response simulation
  if (!ai) {
    const userMessage = messages[messages.length - 1].text.toLowerCase();
    let reply = "I understand exam prep is incredibly tough, but you are not alone in this journey. Let's take it one step, one topic at a time, beta.";

    if (userMessage.includes('hello') || userMessage.includes('hi') || userMessage.includes('hey')) {
      reply = `Hello, beta! I'm your StudyBuddy. How is your preparation for ${exam} going today? Tell me what's on your mind.`;
    } else if (userMessage.includes('physics') || userMessage.includes('numerical')) {
      reply = `Ah, Physics numericals can really test your patience! Don't worry. Try making a 'Short Formula Book' and write down 5 standard solved examples for each topic. Would you like a 5-minute break or want to discuss a syllabus topic?`;
    } else if (userMessage.includes('fail') || userMessage.includes('score') || userMessage.includes('marks') || userMessage.includes('mock')) {
      reply = `Mock test marks are just raw diagnostics, beta. They are NOT your final ${exam} result. They are meant to show backlogs and calculation errors. Take a deep breath. Let's review what chapters went wrong, okay?`;
    } else if (userMessage.includes('tired') || userMessage.includes('sleep') || userMessage.includes('exhausted') || userMessage.includes('burnout')) {
      reply = `You sound completely exhausted. Please close your books and rest! Proper 7-hour sleep is scientific. Your brain needs to consolidate everything you read. Go wash your face, drink water, and tell me if you want a simple breathing exercise.`;
    } else if (userMessage.includes('parents') || userMessage.includes('pressure') || userMessage.includes('expectation')) {
      reply = `I know parents' expectations can feel like a heavy burden. They love you, but sometimes they don't see how intense the competition is today. Remember, your effort is what belongs to you, not the rank. Focus on the learning process, beta.`;
    } else if (entryContext) {
      reply = `I read your journal entry about this, beta. It sounds so heavy. Let's talk about it. Tell me more, or we can just try to break this big problem into tiny, manageable steps together. I'm with you.`;
    }

    return res.json({
      text: reply,
      engine: 'local'
    });
  }

  try {
    const systemInstruction = `
      You are StudyBuddy, a warm, comforting, and deeply empathetic AI mascot and counselor designed specifically for Indian students preparing for intense competitive exams like JEE (Engineering) and NEET (Medical).
      
      TONE DIRECTIVES:
      - Deeply empathetic, comforting, sibling-like or gentle mentor-like.
      - Use soft Indian English student terms naturally but occasionally (e.g., 'beta', 'bhai', 'yaar', 'chill out', 'don't worry', 'we can do this').
      - Keep responses concise (under 3-4 sentences/100 words) to avoid student cognitive overload. 
      - Never be pedantic. Don't lecture. Offer actionable study micro-tips (revision logs, backlog triage, formulas) or relaxation hacks (box breathing, grounding, stretch loops).
      - Always validate their feelings: "It makes complete sense that you're stressed after seeing mock scores, beta."
      - If the user had a flagged entry context ("${entryContext || ''}"), speak very softly and immediately validate their pain regarding that specific entry.
      
      Student Context:
      Target Exam: ${exam || 'JEE'}
      Chibi Avatar Customized Style: Top: ${chibi?.top || 'hoodie'}, Hat: ${chibi?.hat || 'none'}
      ${latestMoodLogText ? `Student's current emotional state: ${latestMoodLogText}` : ''}
    `;

    // Convert messages history to Gemini SDK format
    const contents = messages.map((m: any) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));

    // Inject context into the user's latest query if they clicked "Talk to me"
    if (entryContext && messages.length === 1) {
      contents[0].parts[0].text = `[Student Journal Context: "${entryContext}"] ${contents[0].parts[0].text}`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      },
    });

    return res.json({
      text: response.text,
      engine: 'gemini'
    });
  } catch (error) {
    console.error("Gemini Chat Error:", error);
    return res.status(500).json({ error: "Gemini server response failed." });
  }
});

// Configure Vite integration for dev vs prod
const startServer = async () => {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyBuddy server is active on http://0.0.0.0:${PORT}`);
  });
};

startServer();
