import React from 'react';
import { AlertCircle, Calendar, Sparkles, BookOpen, Trash2, ShieldAlert, ChevronRight, Activity } from 'lucide-react';
import { Entry, Insight } from '../types';

interface NotificationPanelProps {
  entries: Entry[];
  insights: Record<string, Insight>;
  activeEntryId: string | null;
  onSelectEntry: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onTalkToMe: (msg: string) => void;
  theme: 'light' | 'dark';
}

export default function NotificationPanel({
  entries,
  insights,
  activeEntryId,
  onSelectEntry,
  onDeleteEntry,
  onTalkToMe,
  theme,
}: NotificationPanelProps) {
  // Find current active insight if any
  const currentInsight = activeEntryId ? insights[activeEntryId] : null;
  const currentEntry = entries.find((e) => e.id === activeEntryId);

  // Helper to format date nicely
  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  // Stress indicator styling
  const getStressDetails = (score: number) => {
    if (score < 30) {
      return {
        color: 'text-emerald-600 dark:text-emerald-400',
        bg: 'bg-emerald-50 dark:bg-emerald-950/20',
        border: 'border-emerald-200/50 dark:border-emerald-900/40',
        label: 'Healthy Calm',
      };
    } else if (score < 60) {
      return {
        color: 'text-amber-600 dark:text-amber-400',
        bg: 'bg-amber-50 dark:bg-amber-950/20',
        border: 'border-amber-200/50 dark:border-amber-900/40',
        label: 'Moderate Stress',
      };
    } else if (score < 75) {
      return {
        color: 'text-orange-600 dark:text-orange-400',
        bg: 'bg-orange-50 dark:bg-orange-950/20',
        border: 'border-orange-200/50 dark:border-orange-900/40',
        label: 'High Academic Tension',
      };
    } else {
      return {
        color: 'text-rose-600 dark:text-rose-400',
        bg: 'bg-rose-50 dark:bg-rose-950/20',
        border: 'border-rose-200/50 dark:border-rose-900/40',
        label: 'CRITICAL BURNOUT',
      };
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800" id="notification-panel-root">
      {/* 1. Header with Active Analysis Status */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/20 flex items-center justify-between" id="insights-header">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-500" />
          <h2 className="font-bold text-slate-800 dark:text-slate-100 text-sm uppercase tracking-wider">Mascot & AI Analytics</h2>
        </div>
        <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-full border border-indigo-500/20">
          Live Tracker
        </span>
      </div>

      <div className="flex-grow overflow-y-auto scrollbar-thin p-4 space-y-5" id="insights-scroll-container">
        {/* 2. Critical Warning Banner with Talk to Me Trigger */}
        {currentInsight?.isCritical && currentInsight.addressMsg && (
          <div
            id="critical-intervention-banner"
            className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 animate-pulse flex flex-col gap-3 shadow-md"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wide">Extreme Stress Flagged</h4>
                <p className="text-xs text-rose-600/90 dark:text-rose-300 mt-1 leading-relaxed">
                  StudyBuddy detected severe exam anxiety, exhaustion, or despair.
                </p>
              </div>
            </div>

            <button
              id="critical-talk-to-me-btn"
              onClick={() => onTalkToMe(currentInsight.addressMsg || 'I read your journal. Let\'s talk, beta.')}
              className="w-full py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              <span>Talk to StudyBuddy</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3. Stress Score Progress Indicator */}
        {currentEntry && (
          <div
            id="stress-score-card"
            className={`p-4 rounded-2xl border ${getStressDetails(currentEntry.stressScore).bg} ${getStressDetails(currentEntry.stressScore).border} transition-all`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Exam Stress Index</span>
              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${getStressDetails(currentEntry.stressScore).color} border border-current/20`}>
                {getStressDetails(currentEntry.stressScore).label}
              </span>
            </div>

            <div className="flex items-end justify-between">
              <div className="relative w-full pr-10">
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-1000 ${
                      currentEntry.stressScore < 30 ? 'bg-emerald-500' : currentEntry.stressScore < 60 ? 'bg-amber-400' : currentEntry.stressScore < 75 ? 'bg-orange-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${currentEntry.stressScore}%` }}
                  />
                </div>
              </div>
              <span className="text-lg font-black text-slate-800 dark:text-slate-100 shrink-0">
                {currentEntry.stressScore}<span className="text-xs text-slate-400 font-normal">/100</span>
              </span>
            </div>
          </div>
        )}

        {/* 4. Study Suggestions / tips */}
        {currentInsight ? (
          <div className="space-y-4" id="ai-insights-active-contents">
            {/* Summary */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-300 leading-relaxed italic">
              &ldquo;{currentInsight.summary}&rdquo;
            </div>

            {/* Study tips */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-yellow-500 animate-pulse" />
                Exam Study Tips ({currentEntry?.mode === 'drawing' ? 'Creative Break' : 'Focused Plan'})
              </span>
              <div className="space-y-1.5" id="insight-study-tips-list">
                {currentInsight.studyTips.map((tip, idx) => (
                  <div key={idx} className="flex gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-indigo-50/20 dark:bg-indigo-500/10 p-2.5 rounded-xl border border-indigo-500/20">
                    <span className="font-extrabold text-indigo-500 dark:text-indigo-400 shrink-0">0{idx + 1}.</span>
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action plan */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-indigo-500" />
                Actionable Stress Relievers
              </span>
              <div className="space-y-1.5" id="insight-action-steps-list">
                {currentInsight.actionPlan.map((action, idx) => (
                  <div key={idx} className="flex gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-emerald-50/20 dark:bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                    <span className="font-extrabold text-emerald-500 dark:text-emerald-400 shrink-0">✓</span>
                    <span>{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center" id="empty-insight-placeholder">
            <Sparkles className="w-8 h-8 text-indigo-300 dark:text-indigo-800 mx-auto animate-bounce" />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">StudyBuddy is waiting for you to type in the Notepad or draw on the board to provide real-time suggestions.</p>
          </div>
        )}

        {/* 5. Journal logs history */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3" id="journal-history-list">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Journal History ({entries.length})
          </span>

          <div className="space-y-2" id="history-entry-cards">
            {entries.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">No entries saved yet.</p>
            ) : (
              entries.map((entry) => (
                <div
                  id={`history-item-${entry.id}`}
                  key={entry.id}
                  onClick={() => onSelectEntry(entry.id)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 group relative ${
                    activeEntryId === entry.id
                      ? 'bg-indigo-50/60 dark:bg-slate-900/50 border-indigo-500/50'
                      : 'bg-slate-50/60 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800/60 hover:bg-slate-100/50 dark:hover:bg-slate-900/40'
                  }`}
                >
                  <div className="min-w-0 flex-grow">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${entry.flagged ? 'bg-rose-500 animate-ping' : 'bg-slate-300'}`} />
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">
                        {entry.title || 'Untitled Entry'}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                      <Calendar className="w-3 h-3" />
                      <span>{formatDate(entry.createdAt)}</span>
                      <span className="text-indigo-400 dark:text-indigo-600 font-bold uppercase">{entry.mode}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getStressDetails(entry.stressScore).bg} ${getStressDetails(entry.stressScore).color}`}>
                      {entry.stressScore}
                    </span>
                    
                    <button
                      id={`delete-entry-${entry.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteEntry(entry.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 dark:hover:text-rose-400 text-slate-400 rounded transition-opacity cursor-pointer"
                      title="Delete Entry"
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
    </div>
  );
}
