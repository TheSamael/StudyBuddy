import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Moon, Sun, LogOut, MessageSquare, BookOpen, Bell, Activity, Upload, Trash2, Paperclip, FileText, X } from 'lucide-react';
import { Entry, Insight, Message, UserProfile, ChibiExpression } from './types';
import Onboarding from './components/Onboarding';
import ChibiAvatar from './components/ChibiAvatar';
import ChatPanel from './components/ChatPanel';
import JournalPanel from './components/JournalPanel';
import NotificationPanel from './components/NotificationPanel';
import { auth } from './lib/firebase.ts';
import { onAuthStateChanged } from 'firebase/auth';
import { request } from './lib/api.ts';

export default function App() {
  // Theme & Profile State
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('studybuddy_theme') as 'light' | 'dark') || 'dark';
  });
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isInitializingAuth, setIsInitializingAuth] = useState(true);

  // Main Workspace States
  const [entries, setEntries] = useState<Entry[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [insights, setInsights] = useState<Record<string, Insight>>({});
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  
  // Status states
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [chibiExpression, setChibiExpression] = useState<ChibiExpression>('idle');
  
  // Responsive navigation (for mobile tabs)
  const [mobileTab, setMobileTab] = useState<'chat' | 'journal' | 'insights'>('journal');
  const [showInsightsSidebar, setShowInsightsSidebar] = useState(true);

  // Full-Screen Chat Toggle State
  const [isChatFullScreen, setIsChatFullScreen] = useState(false);

  // Daily Mood Logging Modal States
  const [showMoodLogModal, setShowMoodLogModal] = useState(false);
  const [moodLogScore, setMoodLogScore] = useState(50);
  const [moodLogNote, setMoodLogNote] = useState('');
  const [moodLogEmoji, setMoodLogEmoji] = useState('😐');
  const [isMoodSubmitting, setIsMoodSubmitting] = useState(false);

  // Study Materials Hub Modal States
  const [showMaterialsModal, setShowMaterialsModal] = useState(false);
  const [materials, setMaterials] = useState<any[]>([]);
  const [isUploadingMaterial, setIsUploadingMaterial] = useState(false);
  const [uploadProgressMsg, setUploadProgressMsg] = useState('');
  const [materialsError, setMaterialsError] = useState('');

  // Apply Theme class
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('studybuddy_theme', theme);
  }, [theme]);

  // Auth State Listener & User Sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setIsInitializingAuth(true);
      if (firebaseUser) {
        setCurrentUser(firebaseUser);
        try {
          const idToken = await firebaseUser.getIdToken();
          const syncRes = await fetch('/api/users/sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${idToken}`
            }
          });
          const syncData = await syncRes.json();
          
          if (syncData.success && syncData.user && syncData.user.onboardingCompleted) {
            setProfile({
              email: firebaseUser.email || '',
              targetExam: syncData.user.targetExam,
              chibi: {
                gender: syncData.user.chibiGender,
                hat: syncData.user.chibiHat,
                top: syncData.user.chibiTop,
                pants: syncData.user.chibiPants,
                shoes: syncData.user.chibiShoes,
                skinColor: syncData.user.chibiSkinColor,
                hairColor: syncData.user.chibiHairColor,
                clothingColor: syncData.user.chibiClothingColor,
              }
            });
            if (syncData.showMoodLog) {
              setShowMoodLogModal(true);
            }
          }
        } catch (err) {
          console.error('Error syncing authentication session with database:', err);
        }
      } else {
        setCurrentUser(null);
        setProfile(null);
      }
      setIsInitializingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  // Track user interaction to detect 2-hour idle gaps
  useEffect(() => {
    if (!profile) return;
    
    // Initialize interaction time on mount if not exists
    if (!localStorage.getItem('last_user_interaction_time')) {
      localStorage.setItem('last_user_interaction_time', Date.now().toString());
    }

    const handleGlobalInteraction = () => {
      const lastTimeStr = localStorage.getItem('last_user_interaction_time');
      const now = Date.now();
      
      if (lastTimeStr) {
        const lastTime = parseInt(lastTimeStr, 10);
        const gapMs = now - lastTime;
        // 2 hours in ms = 2 * 60 * 60 * 1000 = 7,200,000 ms
        if (gapMs >= 7200000) {
          setShowMoodLogModal(true);
        }
      }
      
      // Update interaction timestamp, throttling to once every 10 seconds for performance
      const lastUpdateStr = localStorage.getItem('last_interaction_stored_time');
      if (!lastUpdateStr || (now - parseInt(lastUpdateStr, 10) > 10000)) {
        localStorage.setItem('last_user_interaction_time', now.toString());
        localStorage.setItem('last_interaction_stored_time', now.toString());
      }
    };

    window.addEventListener('click', handleGlobalInteraction);
    window.addEventListener('keydown', handleGlobalInteraction);
    return () => {
      window.removeEventListener('click', handleGlobalInteraction);
      window.removeEventListener('keydown', handleGlobalInteraction);
    };
  }, [profile]);

  // Load database workspace data
  useEffect(() => {
    if (!profile || !currentUser) return;

    const loadData = async () => {
      try {
        // 1. Fetch Entries
        const entriesData = await request<Entry[]>('/api/entries');
        if (entriesData && entriesData.length > 0) {
          setEntries(entriesData);
          setActiveEntryId(entriesData[0].id);
        } else {
          // Create initial welcome entry in PostgreSQL
          const initialEntry: Entry = {
            id: 'initial-welcome',
            title: 'Starting my StudyBuddy Journey',
            content: `Today is a fresh start for my ${profile.targetExam} preparation. Writing down how I feel can help clear my mind when I feel stuck or anxious. I can type my revision notes here, or draw on the board to take a calm, creative break.`,
            mode: 'notepad',
            createdAt: new Date().toISOString(),
            stressScore: 25,
            flagged: false,
          };
          setEntries([initialEntry]);
          setActiveEntryId(initialEntry.id);
          
          await request<Entry>('/api/entries', {
            method: 'POST',
            body: JSON.stringify(initialEntry),
          });
        }

        // 2. Fetch Insights
        const insightsList = await request<Insight[]>('/api/insights');
        const insightsMap: Record<string, Insight> = {};
        if (insightsList) {
          insightsList.forEach((ins) => {
            insightsMap[ins.entryId] = ins;
          });
        }
        setInsights(insightsMap);

        // 3. Fetch Messages
        const messagesList = await request<Message[]>('/api/messages');
        if (messagesList && messagesList.length > 0) {
          setChatMessages(messagesList);
        } else {
          const welcomeMsg: Message = {
            id: 'chat-welcome-msg',
            sender: 'ai',
            text: `Hey beta! I am your StudyBuddy. Preparing for ${profile.targetExam} is an intense marathon, and I'm right here with you on your desk. Talk to me if you're feeling stressed, or type your revision schedule in the journal. How are you feeling today?`,
            timestamp: new Date().toISOString(),
          };
          setChatMessages([welcomeMsg]);
          await request('/api/messages', {
            method: 'POST',
            body: JSON.stringify(welcomeMsg),
          });
        }
      } catch (err) {
        console.error('Failed to load user workspace data from Cloud SQL:', err);
      }
    };

    loadData();
  }, [profile, currentUser]);

  // Autosave current active entry details
  const handleUpdateActiveEntry = (updated: Partial<Entry>) => {
    if (!profile || !activeEntryId) return;

    const newEntries = entries.map((e) => {
      if (e.id === activeEntryId) {
        // Trigger typing expression on mascot when user modifies content
        if (updated.content && updated.content !== e.content) {
          setChibiExpression('typing');
          setTimeout(() => setChibiExpression('idle'), 1500);
        }
        return { ...e, ...updated };
      }
      return e;
    });

    setEntries(newEntries);
    
    // Save to PostgreSQL
    const updatedEntry = newEntries.find((e) => e.id === activeEntryId);
    if (updatedEntry) {
      request<Entry>('/api/entries', {
        method: 'POST',
        body: JSON.stringify(updatedEntry),
      }).catch((err) => console.error('Database autosave error:', err));
    }
  };

  // Create a brand new blank entry
  const handleCreateNewEntry = async () => {
    if (!profile) return;
    const newEntry: Entry = {
      id: Math.random().toString(36).substring(7),
      title: 'New Study Log',
      content: '',
      mode: 'notepad',
      createdAt: new Date().toISOString(),
      stressScore: 30,
      flagged: false,
    };
    
    setEntries([newEntry, ...entries]);
    setActiveEntryId(newEntry.id);

    try {
      await request<Entry>('/api/entries', {
        method: 'POST',
        body: JSON.stringify(newEntry),
      });
    } catch (err) {
      console.error('Failed to create new log in PostgreSQL:', err);
    }
  };

  // Select an old entry
  const handleSelectEntry = (id: string) => {
    setActiveEntryId(id);
    const selected = entries.find((e) => e.id === id);
    if (selected && selected.flagged) {
      setChibiExpression('concerned');
    } else {
      setChibiExpression('idle');
    }
  };

  // Delete an entry from log
  const handleDeleteEntry = async (id: string) => {
    if (!profile) return;
    const filtered = entries.filter((e) => e.id !== id);
    setEntries(filtered);

    // Cleanup associated insight
    const newInsights = { ...insights };
    delete newInsights[id];
    setInsights(newInsights);

    if (activeEntryId === id) {
      setActiveEntryId(filtered.length > 0 ? filtered[0].id : null);
    }

    try {
      await request(`/api/entries/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error('Failed to delete log in PostgreSQL:', err);
    }
  };

  // Passive Observer: Trigger backend analysis on Notepad/Markdown
  const handleAnalyzeActiveEntry = async () => {
    if (!profile || !activeEntryId) return;
    const activeEntry = entries.find((e) => e.id === activeEntryId);
    if (!activeEntry || !activeEntry.content.trim()) return;

    setIsAnalyzing(true);
    setChibiExpression('typing');

    try {
      const response = await fetch('/api/analyze-journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeEntry.title,
          content: activeEntry.content,
          exam: profile.targetExam,
        }),
      });

      const data = await response.json();

      // Update stress details on active entry in React and DB
      handleUpdateActiveEntry({
        stressScore: data.stressScore,
        flagged: data.flagged,
      });

      // Save insight
      const newInsight: Insight = {
        id: Math.random().toString(36).substring(7),
        entryId: activeEntryId,
        timestamp: new Date().toISOString(),
        summary: data.summary,
        studyTips: data.studyTips,
        actionPlan: data.actionPlan,
        isCritical: data.flagged,
        addressMsg: data.addressMsg,
      };

      const updatedInsights = { ...insights, [activeEntryId]: newInsight };
      setInsights(updatedInsights);

      // Save insight to PostgreSQL
      await request('/api/insights', {
        method: 'POST',
        body: JSON.stringify(newInsight),
      });

      if (data.flagged) {
        setChibiExpression('concerned');
      } else {
        setChibiExpression('idle');
      }
    } catch (err) {
      console.error('Failed to run AI analysis:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Direct active support Chat handler
  const handleSendMessage = async (text: string) => {
    if (!profile) return;

    const userMsg: Message = {
      id: Math.random().toString(36).substring(7),
      sender: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...chatMessages, userMsg];
    setChatMessages(updatedMessages);

    // Save user message to database
    request<Message>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(userMsg),
    }).catch((err) => console.error('Error saving user message to database:', err));

    setIsAiTyping(true);
    setChibiExpression('typing');

    try {
      // Fetch response from server-side active Chat AI
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages.slice(-10), // Send last 10 messages for context
          chibi: profile.chibi,
          exam: profile.targetExam,
        }),
      });

      const data = await response.json();

      const aiReply: Message = {
        id: Math.random().toString(36).substring(7),
        sender: 'ai',
        text: data.text,
        timestamp: new Date().toISOString(),
      };

      const finalMessages = [...updatedMessages, aiReply];
      setChatMessages(finalMessages);

      // Save AI reply to database
      await request<Message>('/api/messages', {
        method: 'POST',
        body: JSON.stringify(aiReply),
      });
    } catch (err) {
      console.error('Chat error:', err);
    } finally {
      setIsAiTyping(false);
      // Keep expression concerned if active entry is highly flagged, else idle
      const activeEntry = entries.find((e) => e.id === activeEntryId);
      setChibiExpression(activeEntry?.flagged ? 'concerned' : 'idle');
    }
  };

  // Crucial Empathy Pivot Flow
  const handleCrucialPivotToChat = async (addressMsg: string) => {
    if (!profile) return;

    // Shift view focus to left panel/chat tab on mobile
    setMobileTab('chat');

    // Create a smooth empathy-infused starting prompt automatically initiated by AI
    const empathyMessage: Message = {
      id: Math.random().toString(36).substring(7),
      sender: 'ai',
      text: addressMsg,
      timestamp: new Date().toISOString(),
    };

    const finalMessages = [...chatMessages, empathyMessage];
    setChatMessages(finalMessages);

    try {
      await request<Message>('/api/messages', {
        method: 'POST',
        body: JSON.stringify(empathyMessage),
      });
    } catch (err) {
      console.error('Failed to save pivot chat message:', err);
    }
  };

  const handleResetChat = async () => {
    if (!profile) return;
    const initialMsg: Message = {
      id: 'chat-welcome-msg',
      sender: 'ai',
      text: `Let's start our chat fresh, beta. What's on your mind?`,
      timestamp: new Date().toISOString(),
    };
    setChatMessages([initialMsg]);

    try {
      await request('/api/messages', { method: 'DELETE' });
      await request<Message>('/api/messages', {
        method: 'POST',
        body: JSON.stringify(initialMsg),
      });
    } catch (err) {
      console.error('Failed to reset chat on PostgreSQL:', err);
    }
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch (err) {
      console.error('Firebase Auth signout error:', err);
    }
    setProfile(null);
    setEntries([]);
    setActiveEntryId(null);
    setInsights({});
    setChatMessages([]);
  };

  // Daily Mood Log Submission
  const handleMoodLogSubmit = async () => {
    setIsMoodSubmitting(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        await fetch('/api/mood-logs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            moodScore: moodLogScore,
            note: `${moodLogEmoji} - ${moodLogNote}`
          })
        });
      }
      setShowMoodLogModal(false);
      localStorage.setItem('last_user_interaction_time', Date.now().toString());
    } catch (err) {
      console.error('Failed to save mood log:', err);
      setShowMoodLogModal(false);
    } finally {
      setIsMoodSubmitting(false);
    }
  };

  // Fetch materials
  const fetchMaterials = async () => {
    try {
      const materialsList = await request<any[]>('/api/study-materials');
      if (materialsList) {
        setMaterials(materialsList);
      }
    } catch (err) {
      console.error('Failed to load study materials:', err);
    }
  };

  // Upload a material file
  const handleUploadMaterial = async (file: File) => {
    if (!file) return;
    setIsUploadingMaterial(true);
    setUploadProgressMsg('Reading file...');
    setMaterialsError('');

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = reader.result as string;
          const idToken = await auth.currentUser?.getIdToken();
          
          setUploadProgressMsg('Uploading material...');
          const res = await fetch('/api/study-materials', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${idToken}`
            },
            body: JSON.stringify({
              name: file.name,
              fileType: file.type.includes('pdf') ? 'pdf' : 'image',
              dataUrl: dataUrl
            })
          });
          const uploadedObj = await res.json();
          if (uploadedObj && !uploadedObj.error) {
            setMaterials(prev => [uploadedObj, ...prev]);
            setUploadProgressMsg('');
          } else {
            setMaterialsError('Upload failed. Try another format.');
          }
        } catch (err: any) {
          console.error(err);
          setMaterialsError('Upload failed: ' + (err.message || 'unknown error'));
        } finally {
          setIsUploadingMaterial(false);
          setUploadProgressMsg('');
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      setIsUploadingMaterial(false);
      setUploadProgressMsg('');
    }
  };

  // Delete a study material
  const handleDeleteMaterial = async (id: string) => {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      await fetch(`/api/study-materials/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      setMaterials(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      console.error('Failed to delete study material:', err);
    }
  };

  // Load materials on demand
  useEffect(() => {
    if (showMaterialsModal && currentUser) {
      fetchMaterials();
    }
  }, [showMaterialsModal, currentUser]);

  if (isInitializingAuth) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 font-sans" id="auth-loading-screen">
        <div className="relative flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-200 border-t-indigo-600 animate-spin" />
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Loading your StudyBuddy deck, beta...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <Onboarding onComplete={setProfile} theme={theme} />;
  }

  const activeEntry = entries.find((e) => e.id === activeEntryId);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 overflow-hidden font-sans" id="studybuddy-app-viewport">
      
      {/* 1. Global Navigation Header Bar */}
      <header className="px-6 py-4 bg-white dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0" id="main-header">
        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <ChibiAvatar config={profile.chibi} expression={chibiExpression} size={70} className="scale-110" />
          </div>
          <div>
            <h1 className="text-base font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              StudyBuddy
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200/20">
                {profile.targetExam} Aspirant
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold mt-0.5">Your supportive desk companion beta.</p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {/* View My Materials Button */}
          <button
            id="view-materials-btn"
            onClick={() => setShowMaterialsModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg transition-all shadow-sm cursor-pointer"
            title="Upload and organize study materials, PDFs, or images"
          >
            <Paperclip className="w-3.5 h-3.5 text-indigo-500" />
            <span>View My Materials</span>
          </button>

          {/* New Entry Button */}
          <button
            id="header-new-entry-btn"
            onClick={handleCreateNewEntry}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-md shadow-indigo-600/10 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create Study Log</span>
          </button>

          {/* Theme Switcher */}
          <button
            id="theme-toggle-btn"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer"
            title="Switch calm environment mode"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {/* Right Sidebar Toggler */}
          <button
            id="insights-sidebar-toggle"
            onClick={() => setShowInsightsSidebar(!showInsightsSidebar)}
            className={`p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer ${
              showInsightsSidebar ? 'text-indigo-500' : 'text-slate-400'
            }`}
            title="Toggle insights & logs history"
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* Logout button */}
          <button
            id="logout-btn"
            onClick={handleLogout}
            className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
            title="Logout and lock workspace"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile-only header avatar center for space savings */}
      <div className="sm:hidden flex items-center justify-between px-4 py-2 bg-slate-100 dark:bg-slate-900/40 shrink-0 border-b border-slate-200 dark:border-slate-800" id="mobile-mascot-head">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
          <Activity className="w-3.5 h-3.5 text-indigo-500" />
          Mascot Status
        </span>
        <ChibiAvatar config={profile.chibi} expression={chibiExpression} size={55} />
      </div>

      {/* 2. Main Workspace (Responsive CSS Grid Split-Screen Layout) */}
      <main className="flex-grow flex overflow-hidden relative" id="main-workspace-flex">
        
        {/* DESKTOP SPLIT PANEL / MOBILE TABS CONTROLLER */}
        <div className="flex-grow grid grid-cols-1 md:grid-cols-12 gap-5 p-5 overflow-hidden" id="workspace-grid-container">
          
          {/* LEFT PANEL: Chat with StudyBuddy (Takes 12 cols if full-screen, else 5 cols on Desktop) */}
          <div className={`${isChatFullScreen ? 'md:col-span-12' : 'md:col-span-5'} h-full ${mobileTab === 'chat' ? 'block' : 'hidden md:block'}`} id="left-workspace-column">
            <ChatPanel
              messages={chatMessages}
              onSendMessage={handleSendMessage}
              isAiTyping={isAiTyping}
              chibi={profile.chibi}
              targetExam={profile.targetExam}
              theme={theme}
              onResetChat={handleResetChat}
              isFullScreen={isChatFullScreen}
              onToggleFullScreen={() => setIsChatFullScreen(!isChatFullScreen)}
            />
          </div>

          {/* RIGHT PANEL: The Journal (Hidden if chat is full-screen, else takes 7 cols) */}
          <div className={`h-full ${showInsightsSidebar ? 'md:col-span-7' : 'md:col-span-7'} ${mobileTab === 'journal' ? 'block' : 'hidden md:block'} ${isChatFullScreen ? 'md:hidden' : ''}`} id="right-workspace-column">
            {activeEntry ? (
              <JournalPanel
                entry={activeEntry}
                onUpdateEntry={handleUpdateActiveEntry}
                onAnalyze={handleAnalyzeActiveEntry}
                isAnalyzing={isAnalyzing}
                theme={theme}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 text-center space-y-4" id="empty-journal-placeholder">
                <BookOpen className="w-10 h-10 text-indigo-300 dark:text-indigo-800 animate-pulse" />
                <div>
                  <h3 className="font-bold text-slate-700 dark:text-slate-300">Your Journal is empty</h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mx-auto mt-1">
                    Click 'Create Study Log' to write notes, plan revision, or sketch to calm down.
                  </p>
                </div>
                <button
                  id="empty-create-btn"
                  onClick={handleCreateNewEntry}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer"
                >
                  Create Study Log
                </button>
              </div>
            )}
          </div>
        </div>

        {/* SLIDING / FIXED SIDEBAR: AI Notifications & History */}
        <AnimatePresence>
          {showInsightsSidebar && (
            <motion.div
              id="sliding-insights-sidebar"
              initial={{ x: 320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 320, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              className={`absolute right-0 top-0 bottom-0 z-30 w-80 shadow-2xl md:relative md:shadow-none h-full shrink-0 ${
                mobileTab === 'insights' ? 'block w-full' : 'hidden md:block'
              }`}
            >
              <NotificationPanel
                entries={entries}
                insights={insights}
                activeEntryId={activeEntryId}
                onSelectEntry={handleSelectEntry}
                onDeleteEntry={handleDeleteEntry}
                onTalkToMe={handleCrucialPivotToChat}
                theme={theme}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 3. Mobile Navigation Tab Bar (WCAG compliant colors and spacing) */}
      <nav className="md:hidden flex items-center justify-around py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/80 shrink-0 z-20" id="mobile-tab-navbar">
        <button
          id="mobile-tab-chat"
          onClick={() => setMobileTab('chat')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            mobileTab === 'chat' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span>Chat AI</span>
        </button>

        <button
          id="mobile-tab-journal"
          onClick={() => setMobileTab('journal')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            mobileTab === 'journal' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Journal</span>
        </button>

        <button
          id="mobile-tab-insights"
          onClick={() => {
            setMobileTab('insights');
            setShowInsightsSidebar(true);
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold relative ${
            mobileTab === 'insights' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          <Bell className="w-5 h-5" />
          <span>Insights</span>
          {entries.some(e => e.flagged) && (
            <span className="absolute top-0 right-1.5 w-2 h-2 bg-rose-500 rounded-full animate-ping" />
          )}
        </button>
      </nav>

      {/* Daily Mood Logging Intercept Modal */}
      {showMoodLogModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in" id="mood-modal-overlay">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl relative" id="mood-modal-container">
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <ChibiAvatar config={profile.chibi} expression={moodLogScore < 40 ? 'concerned' : 'idle'} size={95} />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight">How is your energy level today, beta?</h2>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Take a deep breath and log your mood to customize today's study guidance context.</p>
              </div>

              {/* Emoji Selectors */}
              <div className="flex justify-around items-center gap-1.5 py-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-900" id="mood-emoji-selectors">
                {[
                  { emoji: '😭', label: 'Burned out', score: 15 },
                  { emoji: '😔', label: 'Anxious', score: 35 },
                  { emoji: '😐', label: 'Focused', score: 55 },
                  { emoji: '🙂', label: 'Motivated', score: 75 },
                  { emoji: '🌟', label: 'Supercharged', score: 95 },
                ].map((item) => (
                  <button
                    key={item.emoji}
                    onClick={() => {
                      setMoodLogEmoji(item.emoji);
                      setMoodLogScore(item.score);
                    }}
                    className={`flex flex-col items-center p-2 rounded-xl border transition-all ${
                      moodLogEmoji === item.emoji
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-900/40 scale-105'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <span className="text-2xl">{item.emoji}</span>
                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 mt-1">{item.label}</span>
                  </button>
                ))}
              </div>

              {/* Intensity Slider */}
              <div className="space-y-1.5 text-left" id="mood-intensity-container">
                <div className="flex justify-between text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  <span>Mood Intensity</span>
                  <span>{moodLogScore}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={moodLogScore}
                  onChange={(e) => setMoodLogScore(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600 dark:accent-indigo-500"
                />
              </div>

              {/* Text Reflection */}
              <div className="space-y-1.5 text-left" id="mood-reflection-container">
                <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Daily reflection or worries?</label>
                <textarea
                  rows={2}
                  value={moodLogNote}
                  onChange={(e) => setMoodLogNote(e.target.value)}
                  placeholder="e.g. Backlog in physics is stressing me out today, or feeling confident after mock test..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>

              {/* Submit */}
              <button
                id="submit-daily-mood-btn"
                onClick={handleMoodLogSubmit}
                disabled={isMoodSubmitting}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isMoodSubmitting ? 'Syncing with deck...' : 'Start My Studying Day'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Study Materials Hub Modal */}
      {showMaterialsModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in" id="materials-modal-overlay">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[85vh] relative" id="materials-modal-container">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800" id="materials-modal-header">
              <div className="flex items-center gap-2">
                <Paperclip className="w-5 h-5 text-indigo-500" />
                <div>
                  <h3 className="font-black text-slate-800 dark:text-slate-100 text-sm uppercase tracking-widest">My Study Materials Hub</h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">Store syllabi, mock tests, formula sheets, or hand-written notes safely.</p>
                </div>
              </div>
              <button
                id="close-materials-btn"
                onClick={() => setShowMaterialsModal(false)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drag & Drop Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.currentTarget.classList.add('border-indigo-500', 'bg-indigo-50/20');
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50/20');
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50/20');
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleUploadMaterial(e.dataTransfer.files[0]);
                }
              }}
              className="mt-4 p-6 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center text-center hover:border-indigo-500/50 hover:bg-slate-50 dark:hover:bg-slate-950/20 transition-all cursor-pointer relative"
              id="materials-upload-zone"
            >
              <input
                type="file"
                id="file-upload-input"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleUploadMaterial(e.target.files[0]);
                  }
                }}
                disabled={isUploadingMaterial}
                accept="application/pdf,image/*"
              />
              <Upload className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Drag & Drop Study Material Here</p>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Supports PDF notes or images. Or, click to browse.</p>
              {isUploadingMaterial && (
                <div className="absolute inset-0 bg-white/90 dark:bg-slate-900/95 flex flex-col items-center justify-center rounded-2xl space-y-2">
                  <div className="w-6 h-6 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                  <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">{uploadProgressMsg}</p>
                </div>
              )}
            </div>

            {materialsError && (
              <p className="text-[10px] text-rose-500 font-bold mt-2 text-center">{materialsError}</p>
            )}

            {/* List of files */}
            <div className="flex-grow overflow-y-auto mt-4 pr-1 space-y-2 scrollbar-thin" id="materials-file-list">
              <h4 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Your Stored Materials ({materials.length})</h4>
              {materials.length === 0 ? (
                <div className="py-8 text-center text-slate-400 dark:text-slate-600 space-y-2">
                  <FileText className="w-8 h-8 mx-auto opacity-40" />
                  <p className="text-xs">No uploaded materials yet. Keep formula sheets or notes handy here!</p>
                </div>
              ) : (
                materials.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-950 transition-all"
                  >
                    <div className="flex items-start gap-2.5 overflow-hidden">
                      <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500 shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="text-left overflow-hidden">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{m.name}</p>
                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-semibold">{m.fileType || 'pdf'} • {new Date(m.createdAt).toLocaleDateString()}</p>
                        
                        {m.summary && (
                          <div className="mt-2 p-2.5 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/30 rounded-lg max-w-lg">
                            <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5 animate-pulse" />
                              StudyBuddy AI Summary
                            </span>
                            <p className="text-[10px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-line">{m.summary}</p>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1 shrink-0">
                      {m.dataUrl && (
                        <a
                          href={m.dataUrl}
                          download={m.name}
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-bold text-indigo-600 dark:text-indigo-400 transition-all cursor-pointer"
                        >
                          Download
                        </a>
                      )}
                      <button
                        id={`delete-material-${m.id}`}
                        onClick={() => handleDeleteMaterial(m.id)}
                        className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                        title="Delete Material"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
