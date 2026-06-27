import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Palette, HelpCircle, Save, Sparkles, Check, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import DrawingBoard from './DrawingBoard';
import { Entry } from '../types';

interface JournalPanelProps {
  entry: Entry;
  onUpdateEntry: (updated: Partial<Entry>) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  theme: 'light' | 'dark';
}

export default function JournalPanel({
  entry,
  onUpdateEntry,
  onAnalyze,
  isAnalyzing,
  theme,
}: JournalPanelProps) {
  const [activeTab, setActiveTab] = useState<'notepad' | 'markdown' | 'drawing'>('notepad');
  const [localTitle, setLocalTitle] = useState(entry.title);
  const [localContent, setLocalContent] = useState(entry.content);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Sync state if active entry changes from outside (e.g., history loaded)
  useEffect(() => {
    setLocalTitle(entry.title);
    setLocalContent(entry.content);
    setActiveTab(entry.mode);
  }, [entry.id]);

  // Debounce autosave to parent state
  useEffect(() => {
    const saveTimeout = setTimeout(() => {
      if (localTitle !== entry.title || localContent !== entry.content || activeTab !== entry.mode) {
        setSaveStatus('saving');
        onUpdateEntry({
          title: localTitle,
          content: localContent,
          mode: activeTab,
        });
        setTimeout(() => setSaveStatus('saved'), 600);
      }
    }, 1000);

    return () => clearTimeout(saveTimeout);
  }, [localTitle, localContent, activeTab]);

  const handleDrawChange = (dataUrl: string) => {
    onUpdateEntry({
      drawingData: dataUrl,
      content: "[Doodle/Drawing Entry]",
      mode: 'drawing'
    });
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-950 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800" id="journal-panel-container">
      {/* 1. Header with Sleek Mode Toggle */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/20 flex flex-wrap items-center justify-between gap-3" id="journal-header">
        
        {/* Toggle Pills */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-900/60 p-1 rounded-xl border border-slate-200/50 dark:border-slate-800/80" id="journal-mode-pills">
          {[
            { id: 'notepad', label: 'Notepad', icon: FileText },
            { id: 'markdown', label: 'Markdown', icon: BookOpen },
            { id: 'drawing', label: 'Drawing Board', icon: Palette },
          ].map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                id={`journal-mode-${mode.id}`}
                key={mode.id}
                onClick={() => {
                  setActiveTab(mode.id as any);
                  onUpdateEntry({ mode: mode.id as any });
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === mode.id
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sync / Save Indicators */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold flex items-center gap-1">
            {saveStatus === 'saving' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
                <span>Saving...</span>
              </>
            ) : saveStatus === 'saved' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Saved locally</span>
              </>
            ) : (
              <span>Autosave active</span>
            )}
          </span>

          <button
            id="journal-analyze-btn"
            onClick={onAnalyze}
            disabled={isAnalyzing || !localContent.trim()}
            className={`p-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 text-xs font-black rounded-lg flex items-center gap-1.5 transition-all cursor-pointer border border-indigo-200/30 disabled:opacity-50`}
            title="Ask StudyBuddy to analyze your text"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : 'animate-pulse'}`} />
            <span>{isAnalyzing ? 'Analyzing...' : 'Ask AI'}</span>
          </button>
        </div>
      </div>

      {/* 2. Title block */}
      {activeTab !== 'drawing' && (
        <div className="px-5 pt-4" id="journal-title-bar">
          <input
            id="journal-title-input"
            type="text"
            value={localTitle}
            onChange={(e) => setLocalTitle(e.target.value)}
            placeholder="Give your session/journal a title (e.g. Backlog Stress, Mechanics revision...)"
            className="w-full text-sm font-extrabold text-slate-800 dark:text-slate-100 bg-transparent border-b border-transparent hover:border-slate-100 focus:border-slate-800 dark:hover:border-slate-800 dark:focus:border-slate-800 pb-1.5 focus:outline-none transition-colors"
          />
        </div>
      )}

      {/* 3. Editor body areas based on tab */}
      <div className="flex-grow overflow-hidden p-5 bg-white dark:bg-slate-950" id="journal-body-canvas">
        {activeTab === 'notepad' && (
          <textarea
            id="journal-notepad-textarea"
            value={localContent}
            onChange={(e) => setLocalContent(e.target.value)}
            placeholder="Write down your thoughts, mock test reviews, frustrations, or revision plan here. Take a deep breath. StudyBuddy is listening, and will analyze your stress level beta..."
            className="w-full h-full text-xs text-slate-700 dark:text-slate-300 bg-transparent resize-none border-none focus:outline-none leading-relaxed font-sans placeholder-slate-400 dark:placeholder-slate-600"
          />
        )}

        {activeTab === 'markdown' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full" id="journal-markdown-split">
            {/* Editor column */}
            <div className="flex flex-col h-full border-r border-slate-100 dark:border-slate-800/60 pr-2">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1.5">Markdown Editor</span>
              <textarea
                id="journal-markdown-textarea"
                value={localContent}
                onChange={(e) => setLocalContent(e.target.value)}
                placeholder="## Today's JEE Prep Revision Plan&#10;- [x] Physics: Mechanics pyqs&#10;- [ ] Chemistry: Organic backlogs&#10;&#10;Write with markdown styling..."
                className="w-full flex-grow text-xs text-slate-700 dark:text-slate-300 bg-transparent resize-none border-none focus:outline-none leading-relaxed font-mono placeholder-slate-400 dark:placeholder-slate-600"
              />
            </div>
            
            {/* Preview Column */}
            <div className="flex flex-col h-full overflow-y-auto pl-2">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1.5">Formatted Preview</span>
              <div className="prose prose-sm max-w-none text-slate-700 dark:text-slate-300 text-xs markdown-body overflow-y-auto leading-relaxed h-full">
                {localContent ? (
                  <ReactMarkdown>{localContent}</ReactMarkdown>
                ) : (
                  <span className="text-slate-400 italic">No markdown preview available. Type in the editor left.</span>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'drawing' && (
          <div className="h-full w-full" id="drawing-board-wrapper">
            <DrawingBoard
              initialData={entry.drawingData}
              onChange={handleDrawChange}
              theme={theme}
            />
          </div>
        )}
      </div>
    </div>
  );
}
