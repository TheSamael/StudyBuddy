import React, { useState, useRef, useEffect } from 'react';
import { Send, Mic, MicOff, Sparkles, AlertCircle, RefreshCw, Maximize2, Minimize2 } from 'lucide-react';
import { ChibiConfig, Message } from '../types';
import ChibiAvatar from './ChibiAvatar';

interface ChatPanelProps {
  messages: Message[];
  onSendMessage: (text: string) => void;
  isAiTyping: boolean;
  chibi: ChibiConfig;
  targetExam: string;
  theme: 'light' | 'dark';
  onResetChat?: () => void;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

export default function ChatPanel({
  messages,
  onSendMessage,
  isAiTyping,
  chibi,
  targetExam,
  theme,
  onResetChat,
  isFullScreen = false,
  onToggleFullScreen,
}: ChatPanelProps) {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<any>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Initialize Native Web Speech API
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-IN'; // Optimized for Indian English accents

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };

      rec.onerror = (event: any) => {
        console.error('Speech Recognition Error:', event.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAiTyping]);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    onSendMessage(inputText.trim());
    setInputText('');
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800" id="chat-panel-container">
      {/* Chat header */}
      <div className="p-4 bg-white/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between" id="chat-header">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/30 flex items-center justify-center text-indigo-500">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 animate-pulse" />
          </div>
          <div>
            <h3 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest">StudyBuddy Assistant</h3>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">Active Exam Counselor ({targetExam})</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onToggleFullScreen && (
            <button
              id="toggle-fullscreen-chat-btn"
              onClick={onToggleFullScreen}
              className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-500 rounded-lg transition-colors cursor-pointer"
              title={isFullScreen ? "Restore split workspace layout" : "Toggle distraction-free full-screen chat"}
            >
              {isFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}

          {onResetChat && (
            <button
              id="reset-chat-btn"
              onClick={onResetChat}
              className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-500 rounded-lg transition-colors cursor-pointer"
              title="Reset Chat Session"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Row Split (Left: Chibi Sidebar, Right: Messages) */}
      <div className="flex-grow flex overflow-hidden">
        {/* Left Side: Chibi Mascot Panel (Only on desktop screens) */}
        <div className="hidden lg:flex flex-col items-center justify-center p-6 bg-slate-50/20 dark:bg-slate-900/20 border-r border-slate-200/60 dark:border-slate-800/60 w-64 shrink-0 h-full text-center space-y-4" id="chat-chibi-sidebar">
          <ChibiAvatar config={chibi} expression={isAiTyping ? 'typing' : 'idle'} size={145} backgroundContext="chat" />
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-100 dark:border-slate-800 shadow-sm relative max-w-[200px]" id="chibi-chat-bubble">
            <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-relaxed">
              {isAiTyping ? "I'm thinking up a great answer, beta... Keep going!" : "Need a study break or revising a backlog? Tell me, beta!"}
            </p>
            {/* Tiny talk bubble tip */}
            <div className="absolute right-full top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white dark:bg-slate-900 border-l border-b border-slate-100 dark:border-slate-800 rotate-45" style={{ marginRight: '-6px' }} />
          </div>
        </div>

        {/* Right Side: Message history list */}
        <div className="flex-grow flex flex-col h-full overflow-hidden" id="chat-conversation-area">
          <div className="flex-grow overflow-y-auto p-4 space-y-4 scrollbar-thin bg-slate-50/30 dark:bg-slate-950/40" id="chat-messages-container">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3" id="chat-empty-intro">
                <Sparkles className="w-10 h-10 text-indigo-300 dark:text-indigo-800 animate-pulse" />
                <div className="max-w-xs">
                  <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">How can I support your prep?</h4>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                    You can ask me to help break down backlogs, give revision hacks, or just vent about mock stress. I'm here for you, beta.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  id={`chat-msg-${m.id}`}
                  key={m.id}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs leading-relaxed shadow-sm transition-all ${
                      m.sender === 'user'
                        ? 'bg-indigo-50 dark:bg-indigo-600/20 text-indigo-900 dark:text-slate-100 border border-indigo-200 dark:border-indigo-500/30 rounded-br-none font-medium'
                        : 'bg-white dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 border border-slate-100 dark:border-slate-800/80 rounded-bl-none font-normal'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            )}

            {/* AI typing simulation animation */}
            {isAiTyping && (
              <div className="flex justify-start" id="ai-typing-indicator">
                <div className="px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80 rounded-2xl rounded-bl-none flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>
        </div>
      </div>

      {/* Input row */}
      <form onSubmit={handleSend} className="p-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2" id="chat-input-form">
        {speechSupported && (
          <button
            id="chat-voice-btn"
            type="button"
            onClick={toggleListening}
            className={`p-2.5 rounded-xl transition-all cursor-pointer ${
              isListening
                ? 'bg-rose-500 text-white animate-pulse ring-4 ring-rose-500/10'
                : 'bg-slate-50 text-slate-500 hover:bg-slate-100 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
            title={isListening ? 'Listening... click to stop' : 'Use voice typing'}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}

        <div className="relative flex-grow">
          <input
            id="chat-text-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={isListening ? 'Speak clearly now...' : 'Message StudyBuddy...'}
            disabled={isListening}
            className="w-full px-4 py-3 pr-10 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all disabled:opacity-60"
          />
        </div>

        <button
          id="chat-send-btn"
          type="submit"
          disabled={!inputText.trim()}
          className="p-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl transition-all cursor-pointer shadow-md shadow-indigo-600/10 flex items-center justify-center shrink-0 active:scale-95 disabled:pointer-events-none"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
