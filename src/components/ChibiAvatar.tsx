import React from 'react';
import { motion } from 'motion/react';
import { ChibiConfig, ChibiExpression } from '../types';

interface ChibiAvatarProps {
  config: ChibiConfig;
  expression: ChibiExpression;
  className?: string;
  size?: number;
  backgroundContext?: 'global' | 'chat' | 'none';
}

export default function ChibiAvatar({
  config,
  expression,
  className = '',
  size = 180,
  backgroundContext = 'global',
}: ChibiAvatarProps) {
  // Color presets
  const skinColors: Record<string, string> = {
    fair: '#FFE0B2',
    warm: '#F5C299',
    dusky: '#D7A17C',
    deep: '#A16A47',
  };

  const skinColor = skinColors[config.skinColor] || config.skinColor || '#FFE0B2';
  const hairColor = config.hairColor || '#334155';
  const clothingColor = config.clothingColor || '#6366F1';

  // Breathing animation (idle)
  const idleTransition = {
    duration: 3,
    repeat: Infinity,
    ease: "easeInOut" as const
  };

  // Head bobbing (typing)
  const typingTransition = {
    duration: 0.4,
    repeat: Infinity,
    ease: "easeInOut" as const
  };

  // Breathing motion values
  let breatheY = [0, -4, 0];
  let breatheScaleY = [1, 1.02, 1];
  let transitionToUse = idleTransition;

  if (expression === 'typing') {
    breatheY = [0, -2, 2, -1, 1, 0];
    breatheScaleY = [1, 1.01, 0.99, 1.01, 0.99, 1];
    transitionToUse = typingTransition;
  } else if (expression === 'concerned') {
    breatheY = [0, -1, 0]; // very slow, shallow breathing
    breatheScaleY = [1, 1.005, 1];
    transitionToUse = { ...idleTransition, duration: 4 };
  }

  return (
    <div className={`flex flex-col items-center justify-center ${className}`} id="chibi-avatar-container">
      {/* Background Wrapper with cozy bedroom or vibrant calm gradients */}
      <div className={`relative p-3 rounded-3xl overflow-hidden flex items-center justify-center transition-all duration-500 ${
        backgroundContext === 'global'
          ? 'bg-gradient-to-tr from-amber-500/10 via-rose-500/5 to-indigo-500/10 dark:from-amber-950/20 dark:via-rose-950/10 dark:to-slate-900 border border-amber-200/20 dark:border-amber-900/10 shadow-lg'
          : backgroundContext === 'chat'
          ? 'bg-gradient-to-br from-teal-500/15 via-emerald-500/5 to-indigo-500/20 dark:from-teal-950/30 dark:via-slate-900 dark:to-indigo-950/40 border border-teal-200/20 dark:border-teal-900/20 shadow-xl'
          : ''
      }`} style={{ width: size + 24, height: size + 24 }}>
        
        {/* Global Cozy Bedroom Elements */}
        {backgroundContext === 'global' && (
          <>
            {/* Soft Warm Bed lamp glow */}
            <div className="absolute top-2 right-2 w-16 h-16 rounded-full bg-amber-400/25 dark:bg-amber-400/10 blur-xl animate-pulse" />
            
            {/* Cozy window grid overlay */}
            <div className="absolute inset-0 opacity-[0.06] dark:opacity-[0.03] pointer-events-none bg-[linear-gradient(to_right,#000_1px,transparent_1px),linear-gradient(to_bottom,#000_1px,transparent_1px)] bg-[size:14px_14px]" />
            
            {/* Soft shadow representing room depth */}
            <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-slate-500/10 to-transparent pointer-events-none" />
          </>
        )}

        {/* Chat Vibrant Calming Elements */}
        {backgroundContext === 'chat' && (
          <>
            {/* Floating calm gradient blobs */}
            <div className="absolute -top-4 -left-4 w-20 h-20 rounded-full bg-emerald-400/10 dark:bg-emerald-500/10 blur-2xl animate-pulse" />
            <div className="absolute -bottom-4 -right-4 w-24 h-24 rounded-full bg-indigo-400/15 dark:bg-indigo-500/10 blur-2xl animate-pulse" style={{ animationDelay: '1.5s' }} />
          </>
        )}

        <motion.svg
          width={size}
          height={size}
          viewBox="0 0 200 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          animate={{ y: breatheY, scaleY: breatheScaleY }}
          transition={transitionToUse}
          className="drop-shadow-lg relative z-10"
        >
        {/* Background Aura (calming ring behind chibi) */}
        <circle cx="100" cy="110" r="85" fill={expression === 'concerned' ? 'rgba(239, 68, 68, 0.08)' : 'rgba(99, 102, 241, 0.06)'} />
        {expression === 'concerned' && (
          <circle cx="100" cy="110" r="75" stroke="#F87171" strokeWidth="1" strokeDasharray="4 4" className="animate-spin-slow" style={{ transformOrigin: '100px 110px' }} />
        )}
        {expression === 'idle' && (
          <circle cx="100" cy="110" r="75" stroke="#818CF8" strokeWidth="1" strokeDasharray="3 6" className="animate-pulse" />
        )}

        {/* 1. Feet & Shoes */}
        <g id="chibi-feet">
          {/* Left Foot */}
          <ellipse
            cx="80"
            cy="195"
            rx="12"
            ry="6"
            fill={config.shoes === 'sneakers' ? '#FFFFFF' : config.shoes === 'boots' ? '#475569' : '#FDA4AF'}
            stroke="#1E293B"
            strokeWidth="3"
          />
          {config.shoes === 'sneakers' && <line x1="72" y1="194" x2="84" y2="194" stroke="#6366F1" strokeWidth="2" />}

          {/* Right Foot */}
          <ellipse
            cx="120"
            cy="195"
            rx="12"
            ry="6"
            fill={config.shoes === 'sneakers' ? '#FFFFFF' : config.shoes === 'boots' ? '#475569' : '#FDA4AF'}
            stroke="#1E293B"
            strokeWidth="3"
          />
          {config.shoes === 'sneakers' && <line x1="112" y1="194" x2="124" y2="194" stroke="#6366F1" strokeWidth="2" />}
        </g>

        {/* 2. Pants */}
        <g id="chibi-legs">
          {config.pants === 'skirt' ? (
            <path
              d="M 68 165 L 132 165 L 138 190 L 62 190 Z"
              fill="#E11D48"
              stroke="#1E293B"
              strokeWidth="3"
            />
          ) : (
            <>
              {/* Left Leg */}
              <rect
                x="70"
                y="160"
                width="18"
                height="32"
                rx="4"
                fill={config.pants === 'jeans' ? '#1D4ED8' : config.pants === 'shorts' ? '#D97706' : '#64748B'}
                stroke="#1E293B"
                strokeWidth="3"
              />
              {/* Right Leg */}
              <rect
                x="112"
                y="160"
                width="18"
                height="32"
                rx="4"
                fill={config.pants === 'jeans' ? '#1D4ED8' : config.pants === 'shorts' ? '#D97706' : '#64748B'}
                stroke="#1E293B"
                strokeWidth="3"
              />
            </>
          )}
        </g>

        {/* 3. Arms (rendering behind top layer if idle/concerned, or in front for typing) */}
        {expression !== 'typing' && (
          <g id="chibi-arms-back">
            {/* Left Arm (Relaxed) */}
            <motion.path
              d="M 60 120 C 45 130 45 150 55 155"
              stroke="#1E293B"
              strokeWidth="10"
              strokeLinecap="round"
              animate={expression === 'concerned' ? { rotate: [-5, 5, -5] } : {}}
              transition={{ repeat: Infinity, duration: 2 }}
            />
            <path d="M 60 120 C 45 130 45 150 55 155" stroke={clothingColor} strokeWidth="6" strokeLinecap="round" />
            <circle cx="55" cy="155" r="5" fill={skinColor} stroke="#1E293B" strokeWidth="2" />

            {/* Right Arm (Relaxed) */}
            <motion.path
              d="M 140 120 C 155 130 155 150 145 155"
              stroke="#1E293B"
              strokeWidth="10"
              strokeLinecap="round"
              animate={expression === 'concerned' ? { rotate: [5, -5, 5] } : {}}
              transition={{ repeat: Infinity, duration: 2 }}
            />
            <path d="M 140 120 C 155 130 155 150 145 155" stroke={clothingColor} strokeWidth="6" strokeLinecap="round" />
            <circle cx="145" cy="155" r="5" fill={skinColor} stroke="#1E293B" strokeWidth="2" />
          </g>
        )}

        {/* 4. Torso & Clothing */}
        <g id="chibi-torso">
          {/* Base Torso / Top */}
          <path
            d="M 62 120 L 138 120 L 132 165 L 68 165 Z"
            fill={clothingColor}
            stroke="#1E293B"
            strokeWidth="3"
            strokeLinejoin="round"
          />

          {/* Hoodie pocket */}
          {config.top === 'hoodie' && (
            <path
              d="M 78 145 Q 100 135 122 145 L 118 160 L 82 160 Z"
              fill="rgba(0,0,0,0.1)"
              stroke="#1E293B"
              strokeWidth="2.5"
            />
          )}

          {/* Sweater stripes */}
          {config.top === 'sweater' && (
            <>
              <line x1="66" y1="135" x2="134" y2="135" stroke="#FFFFFF" strokeWidth="3" />
              <line x1="67" y1="150" x2="133" y2="150" stroke="#FFFFFF" strokeWidth="3" />
            </>
          )}

          {/* Collar detail */}
          <path d="M 90 120 Q 100 130 110 120" stroke="#1E293B" strokeWidth="3" fill="none" />
        </g>

        {/* 5. Typing Arms (Rendered in front when typing) */}
        {expression === 'typing' && (
          <g id="chibi-arms-typing">
            {/* Left Arm Typing (moving fast) */}
            <motion.path
              d="M 60 125 Q 75 125 88 135"
              stroke="#1E293B"
              strokeWidth="9"
              strokeLinecap="round"
              animate={{ y: [-3, 3, -3], x: [-1, 2, -1] }}
              transition={{ repeat: Infinity, duration: 0.2 }}
            />
            <path d="M 60 125 Q 75 125 88 135" stroke={clothingColor} strokeWidth="5" strokeLinecap="round" />
            <circle cx="88" cy="135" r="4.5" fill={skinColor} stroke="#1E293B" strokeWidth="2" />

            {/* Right Arm Typing (moving fast) */}
            <motion.path
              d="M 140 125 Q 125 125 112 135"
              stroke="#1E293B"
              strokeWidth="9"
              strokeLinecap="round"
              animate={{ y: [3, -3, 3], x: [1, -2, 1] }}
              transition={{ repeat: Infinity, duration: 0.2, delay: 0.1 }}
            />
            <path d="M 140 125 Q 125 125 112 135" stroke={clothingColor} strokeWidth="5" strokeLinecap="round" />
            <circle cx="112" cy="135" r="4.5" fill={skinColor} stroke="#1E293B" strokeWidth="2" />

            {/* Floating mechanical keyboard notes */}
            <motion.circle cx="85" cy="120" r="1.5" fill="#A5B4FC" animate={{ y: [120, 100], opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.6 }} />
            <motion.circle cx="115" cy="122" r="1.5" fill="#C7D2FE" animate={{ y: [122, 105], opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.7, delay: 0.3 }} />
          </g>
        )}

        {/* 6. Hair Back (for longer hairstyles) */}
        {config.gender === 'feminine' && (
          <g id="chibi-hair-back">
            {/* Long pigtails or hair back */}
            <path
              d="M 55 90 C 20 110 30 170 45 160 C 50 155 52 130 55 110 Z"
              fill={hairColor}
              stroke="#1E293B"
              strokeWidth="3"
            />
            <path
              d="M 145 90 C 180 110 170 170 155 160 C 150 155 148 130 145 110 Z"
              fill={hairColor}
              stroke="#1E293B"
              strokeWidth="3"
            />
          </g>
        )}

        {/* 7. Neck */}
        <rect x="92" y="110" width="16" height="15" fill={skinColor} stroke="#1E293B" strokeWidth="3" />

        {/* 8. Head & Ears */}
        <g id="chibi-head">
          {/* Ears */}
          <circle cx="58" cy="90" r="8" fill={skinColor} stroke="#1E293B" strokeWidth="3" />
          <circle cx="142" cy="90" r="8" fill={skinColor} stroke="#1E293B" strokeWidth="3" />

          {/* Main Face Shape */}
          <path
            d="M 58 90 C 58 130 142 130 142 90 C 142 55 58 55 58 90 Z"
            fill={skinColor}
            stroke="#1E293B"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Blush (Rosy cheeks) */}
          <circle cx="72" cy="102" r="6" fill="#F43F5E" fillOpacity="0.25" />
          <circle cx="128" cy="102" r="6" fill="#F43F5E" fillOpacity="0.25" />
        </g>

        {/* 9. Hair Front */}
        <g id="chibi-hair-front">
          {config.gender === 'masculine' ? (
            // Spiky short hair
            <path
              d="M 56 82 C 60 45 140 45 144 82 C 135 70 120 75 110 65 C 100 75 90 65 80 75 C 70 65 62 72 56 82 Z"
              fill={hairColor}
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          ) : config.gender === 'neutral' ? (
            // Medium wavy hair
            <path
              d="M 55 85 C 55 45 145 45 145 85 C 132 75 125 80 115 70 C 105 82 95 72 85 80 C 75 70 68 80 55 85 Z"
              fill={hairColor}
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          ) : (
            // Feminine bangs/fringe
            <path
              d="M 55 88 C 55 40 145 40 145 88 C 138 78 128 72 118 85 C 108 65 92 65 82 85 C 72 72 62 78 55 88 Z"
              fill={hairColor}
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          )}
        </g>

        {/* 10. Eyes & Expression Details */}
        <g id="chibi-face-details">
          {expression === 'idle' && (
            <>
              {/* Soft Blinking Eyes (anime happy arches or round shiny) */}
              <g className="animate-blink">
                <circle cx="82" cy="92" r="6" fill="#1E293B" />
                <circle cx="80" cy="90" r="2" fill="#FFFFFF" />
                <circle cx="118" cy="92" r="6" fill="#1E293B" />
                <circle cx="116" cy="90" r="2" fill="#FFFFFF" />
              </g>
              {/* Cute smiling mouth */}
              <path d="M 96 102 Q 100 106 104 102" stroke="#1E293B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              {/* Gentle brows */}
              <path d="M 76 82 Q 82 80 88 83" stroke="#1E293B" strokeWidth="2" fill="none" />
              <path d="M 124 82 Q 118 80 112 83" stroke="#1E293B" strokeWidth="2" fill="none" />
            </>
          )}

          {expression === 'typing' && (
            <>
              {/* Determined focused squint */}
              <path d="M 74 93 Q 82 89 90 93" stroke="#1E293B" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M 126 93 Q 118 89 110 93" stroke="#1E293B" strokeWidth="3" fill="none" strokeLinecap="round" />
              {/* Focused small straight mouth */}
              <line x1="96" y1="103" x2="104" y2="103" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
              {/* High concentrated eyebrows */}
              <path d="M 75 80 L 89 80" stroke="#1E293B" strokeWidth="2.5" />
              <path d="M 125 80 L 111 80" stroke="#1E293B" strokeWidth="2.5" />
            </>
          )}

          {expression === 'concerned' && (
            <>
              {/* Downcast/sad/concerned eyes */}
              <path d="M 74 95 Q 82 101 90 95" stroke="#1E293B" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M 126 95 Q 118 101 110 95" stroke="#1E293B" strokeWidth="3" fill="none" strokeLinecap="round" />
              {/* Worried frown */}
              <path d="M 96 106 Q 100 101 104 106" stroke="#1E293B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              {/* Worried slanting eyebrows */}
              <path d="M 76 83 Q 82 85 88 80" stroke="#1E293B" strokeWidth="2" fill="none" />
              <path d="M 124 83 Q 118 85 112 80" stroke="#1E293B" strokeWidth="2" fill="none" />
              {/* Small sweat drop (cliche anime concern) */}
              <motion.path
                d="M 132 76 C 132 76 136 82 134 84 C 132 86 130 84 130 84 Z"
                fill="#38BDF8"
                animate={{ y: [0, 4, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
            </>
          )}
        </g>

        {/* 11. Customization Accessories (Hat, glasses, cap) */}
        <g id="chibi-accessories">
          {config.hat === 'nerd-glasses' && (
            <g id="accessory-nerd-glasses">
              {/* Left Lens */}
              <circle cx="82" cy="92" r="13" stroke="#1E293B" strokeWidth="3" fill="none" />
              {/* Right Lens */}
              <circle cx="118" cy="92" r="13" stroke="#1E293B" strokeWidth="3" fill="none" />
              {/* Bridge */}
              <line x1="95" y1="92" x2="105" y2="92" stroke="#1E293B" strokeWidth="3" />
              {/* Frames temples */}
              <line x1="58" y1="90" x2="69" y2="90" stroke="#1E293B" strokeWidth="3" />
              <line x1="142" y1="90" x2="131" y2="90" stroke="#1E293B" strokeWidth="3" />
            </g>
          )}

          {config.hat === 'graduation-cap' && (
            <g id="accessory-grad-cap">
              {/* Cap base */}
              <polygon points="60,50 100,32 140,50 100,68" fill="#1E293B" stroke="#000000" strokeWidth="1" />
              <rect x="85" y="55" width="30" height="12" fill="#1E293B" />
              {/* Tassel */}
              <line x1="100" y1="50" x2="130" y2="65" stroke="#FBBF24" strokeWidth="2" />
              <circle cx="130" cy="65" r="2.5" fill="#FBBF24" />
            </g>
          )}

          {config.hat === 'headbands' && (
            <g id="accessory-headband">
              <path d="M 64 65 Q 100 50 136 65" stroke="#10B981" strokeWidth="8" fill="none" strokeLinecap="round" />
              {/* Stripe */}
              <path d="M 66 65 Q 100 50 134 65" stroke="#FFFFFF" strokeWidth="2.5" fill="none" />
            </g>
          )}

          {config.hat === 'flower' && (
            <g id="accessory-flower" transform="translate(126, 52)">
              <circle cx="0" cy="0" r="6" fill="#FCD34D" />
              <circle cx="-6" cy="0" r="5" fill="#FFFFFF" />
              <circle cx="6" cy="0" r="5" fill="#FFFFFF" />
              <circle cx="0" cy="-6" r="5" fill="#FFFFFF" />
              <circle cx="0" cy="6" r="5" fill="#FFFFFF" />
            </g>
          )}
        </g>
      </motion.svg>
      </div>
      
      {/* Small interactive tag under avatar */}
      <span className={`mt-2 text-xs font-semibold px-2 py-0.5 rounded-full border ${
        expression === 'concerned' 
          ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50' 
          : expression === 'typing' 
          ? 'bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-400 dark:border-indigo-900/50 animate-pulse'
          : 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50'
      }`}>
        {expression === 'concerned' ? 'Concerned' : expression === 'typing' ? 'Working...' : 'Calm'}
      </span>
    </div>
  );
}
