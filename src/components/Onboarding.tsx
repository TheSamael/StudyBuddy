import React, { useState } from 'react';
import { Shield, Sparkles, LogIn, Check, GraduationCap, Search, ChevronDown, MessageSquare } from 'lucide-react';
import { ChibiConfig, UserProfile } from '../types';
import ChibiAvatar from './ChibiAvatar';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup,
  sendPasswordResetEmail
} from 'firebase/auth';

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
  theme: 'light' | 'dark';
}

export default function Onboarding({ onComplete, theme }: OnboardingProps) {
  // Mode: 'login' | 'customize'
  const [mode, setMode] = useState<'login' | 'customize'>('login');
  const [isSignUp, setIsSignUp] = useState(false);
  
  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [passwordResetMsg, setPasswordResetMsg] = useState('');

  // Chibi & Profile Config State
  const [gender, setGender] = useState<'masculine' | 'feminine' | 'neutral'>('neutral');
  const [hat, setHat] = useState<ChibiConfig['hat']>('none');
  const [top, setTop] = useState<ChibiConfig['top']>('hoodie');
  const [pants, setPants] = useState<ChibiConfig['pants']>('jeans');
  const [shoes, setShoes] = useState<ChibiConfig['shoes']>('sneakers');
  const [skinColor, setSkinColor] = useState('fair');
  const [hairColor, setHairColor] = useState('#334155');
  const [clothingColor, setClothingColor] = useState('#6366F1');
  
  // Target Exam State (Searchable Dropdown & Gen AI validation)
  const [targetExam, setTargetExam] = useState<string>('JEE');
  const [customExam, setCustomExam] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  
  // Gen AI Validation Loop State
  const [examValidationState, setExamValidationState] = useState<'none' | 'validating' | 'invalid' | 'interactive'>('none');
  const [examExplanation, setExamExplanation] = useState<string>('');
  const [examExplanationError, setExamExplanationError] = useState<string>('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (isSignUp) {
      const meetsMinLength = password.length >= 8;
      const meetsUppercase = /[A-Z]/.test(password);
      const meetsNumber = /\d/.test(password);
      const meetsSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

      if (!meetsMinLength || !meetsUppercase || !meetsNumber || !meetsSpecial) {
        setError('Password does not meet all security criteria.');
        return;
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else {
      if (password.length < 6) {
        setError('Password must be at least 6 characters');
        return;
      }
    }

    setIsLoading(true);
    setError('');
    setPasswordResetMsg('');

    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }

      // Sync user profile with PostgreSQL
      const idToken = await auth.currentUser?.getIdToken();
      const response = await fetch('/api/users/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        }
      });
      const data = await response.json();

      // If user exists and has customized in the database, skip customization step
      if (!isSignUp && data.user && data.user.onboardingCompleted) {
        onComplete({
          email: auth.currentUser?.email || email,
          targetExam: data.user.targetExam,
          chibi: {
            gender: data.user.chibiGender,
            hat: data.user.chibiHat,
            top: data.user.chibiTop,
            pants: data.user.chibiPants,
            shoes: data.user.chibiShoes,
            skinColor: data.user.chibiSkinColor,
            hairColor: data.user.chibiHairColor,
            clothingColor: data.user.chibiClothingColor,
          }
        });
      } else {
        setMode('customize');
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Email already in use.');
      } else if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        setError('Incorrect email or password.');
      } else {
        setError(err.message || 'Authentication failed.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError('Please enter your email address in the Email field first.');
      setPasswordResetMsg('');
      return;
    }
    setIsLoading(true);
    setError('');
    setPasswordResetMsg('');
    try {
      await sendPasswordResetEmail(auth, email);
      setPasswordResetMsg('A password reset link has been sent to your email.');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/user-not-found') {
        setError('No account found with this email.');
      } else {
        setError(err.message || 'Failed to send password reset email.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError('');
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const response = await fetch('/api/users/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        }
      });
      const data = await response.json();

      // Skip customization if they already have settings
      if (data.user && data.user.onboardingCompleted) {
        onComplete({
          email: result.user.email || '',
          targetExam: data.user.targetExam,
          chibi: {
            gender: data.user.chibiGender,
            hat: data.user.chibiHat,
            top: data.user.chibiTop,
            pants: data.user.chibiPants,
            shoes: data.user.chibiShoes,
            skinColor: data.user.chibiSkinColor,
            hairColor: data.user.chibiHairColor,
            clothingColor: data.user.chibiClothingColor,
          }
        });
      } else {
        setEmail(result.user.email || '');
        setMode('customize');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Google Sign-In failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const getChibiConfig = (): ChibiConfig => ({
    gender,
    hat,
    top,
    pants,
    shoes,
    skinColor,
    hairColor,
    clothingColor,
  });

  const handleFinishOnboarding = async () => {
    setError('');
    const finalExamName = targetExam === 'Other' ? customExam.trim() : targetExam;

    if (targetExam === 'Other' && !customExam.trim()) {
      setError('Please specify your custom target exam name.');
      return;
    }

    setIsLoading(true);
    const config = getChibiConfig();
    try {
      const idToken = await auth.currentUser?.getIdToken();
      
      // If user selected 'Other' and hasn't completed interactive description yet, validate it first!
      if (targetExam === 'Other' && examValidationState !== 'interactive') {
        setExamValidationState('validating');
        const valRes = await fetch('/api/validate-exam', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({ exam: finalExamName })
        });
        const valData = await valRes.json();
        
        if (!valData.recognized) {
          // If NOT recognized, show the explanation input
          setExamValidationState('invalid');
          setIsLoading(false);
          return;
        }
      }

      if (idToken) {
        await fetch('/api/users/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            targetExam: finalExamName,
            chibiGender: gender,
            chibiHat: hat,
            chibiTop: top,
            chibiPants: pants,
            chibiShoes: shoes,
            chibiSkinColor: skinColor,
            chibiHairColor: hairColor,
            chibiClothingColor: clothingColor,
          })
        });
      }

      onComplete({
        email: auth.currentUser?.email || email || 'aspirant@studybuddy.in',
        chibi: config,
        targetExam: finalExamName,
      });
    } catch (err) {
      console.error('Error saving mascot configuration:', err);
      onComplete({
        email: auth.currentUser?.email || email || 'aspirant@studybuddy.in',
        chibi: config,
        targetExam: finalExamName,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExplainExam = async () => {
    if (!examExplanation.trim()) {
      setExamExplanationError('Please tell me a bit about what subjects the exam covers beta.');
      return;
    }

    setIsLoading(true);
    setExamExplanationError('');

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const response = await fetch('/api/process-exam-details', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          exam: customExam.trim(),
          details: examExplanation.trim()
        })
      });
      await response.json();

      // Proceed to save profile with the custom exam and advance onboarding!
      const config = getChibiConfig();
      const finalExamName = customExam.trim();

      if (idToken) {
        await fetch('/api/users/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            targetExam: finalExamName,
            chibiGender: gender,
            chibiHat: hat,
            chibiTop: top,
            chibiPants: pants,
            chibiShoes: shoes,
            chibiSkinColor: skinColor,
            chibiHairColor: hairColor,
            chibiClothingColor: clothingColor,
          })
        });
      }

      onComplete({
        email: auth.currentUser?.email || email || 'aspirant@studybuddy.in',
        chibi: config,
        targetExam: finalExamName,
      });
    } catch (err) {
      console.error('Error in handleExplainExam:', err);
      // fallback and proceed
      const config = getChibiConfig();
      onComplete({
        email: auth.currentUser?.email || email || 'aspirant@studybuddy.in',
        chibi: config,
        targetExam: customExam.trim(),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkipCustomization = async () => {
    setIsLoading(true);
    const defaultChibi: ChibiConfig = {
      gender: 'neutral',
      hat: 'none',
      top: 'hoodie',
      pants: 'jeans',
      shoes: 'sneakers',
      skinColor: 'fair',
      hairColor: '#334155',
      clothingColor: '#6366F1',
    };
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken) {
        await fetch('/api/users/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            targetExam: 'JEE',
            chibiGender: 'neutral',
            chibiHat: 'none',
            chibiTop: 'hoodie',
            chibiPants: 'jeans',
            chibiShoes: 'sneakers',
            chibiSkinColor: 'fair',
            chibiHairColor: '#334155',
            chibiClothingColor: '#6366F1',
          })
        });
      }

      onComplete({
        email: auth.currentUser?.email || email || 'aspirant@studybuddy.in',
        chibi: defaultChibi,
        targetExam: 'JEE',
      });
    } catch (err) {
      console.error('Error skipping mascot configuration:', err);
      onComplete({
        email: auth.currentUser?.email || email || 'aspirant@studybuddy.in',
        chibi: defaultChibi,
        targetExam: 'JEE',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const hairColors = [
    { name: 'Slate', hex: '#334155' },
    { name: 'Midnight', hex: '#0F172A' },
    { name: 'Brown', hex: '#78350F' },
    { name: 'Blonde', hex: '#F59E0B' },
    { name: 'Rose', hex: '#EC4899' },
  ];

  const outfitColors = [
    { name: 'Calm Indigo', hex: '#6366F1' },
    { name: 'Sage Green', hex: '#10B981' },
    { name: 'Rose Dust', hex: '#F43F5E' },
    { name: 'Warm Amber', hex: '#F59E0B' },
    { name: 'Ocean Blue', hex: '#06B6D4' },
  ];

  const skinTones = [
    { name: 'Fair', key: 'fair', hex: '#FFE0B2' },
    { name: 'Warm', key: 'warm', hex: '#F5C299' },
    { name: 'Dusky', key: 'dusky', hex: '#D7A17C' },
    { name: 'Deep', key: 'deep', hex: '#A16A47' },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-stone-50 dark:bg-slate-950 font-sans" id="onboarding-root">
      {/* Absolute calming background glows */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 rounded-full bg-indigo-200/20 dark:bg-indigo-900/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 rounded-full bg-emerald-200/20 dark:bg-emerald-900/10 blur-3xl pointer-events-none" />

      {mode === 'login' ? (
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl relative z-10" id="login-container">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl mb-3 text-indigo-600 dark:text-indigo-400">
              <GraduationCap className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Welcome to StudyBuddy</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">Your empathetic companion for competitive exam preparation.</p>
          </div>

          {error && (
            <div className="p-3 mb-4 text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/20 dark:text-rose-400 rounded-xl border border-rose-200/40" id="auth-error">
              {error}
            </div>
          )}

          {passwordResetMsg && (
            <div className="p-3 mb-4 text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-400 rounded-xl border border-emerald-200/40">
              {passwordResetMsg}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4" id="login-form">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wider">Email Address</label>
              <input
                id="auth-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@exam-aspirant.in"
                className="w-full px-4 py-3 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              {isSignUp && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium italic mt-1">
                  Please ensure the email is a valid and accessible email.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wider">Password</label>
              <input
                id="auth-password-input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              {isSignUp && (
                <div className="mt-2 space-y-1 bg-slate-50 dark:bg-slate-950/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Security Criteria:</p>
                  {[
                    { label: 'At least 8 characters', met: password.length >= 8 },
                    { label: 'At least 1 Uppercase letter', met: /[A-Z]/.test(password) },
                    { label: 'At least 1 Number', met: /\d/.test(password) },
                    { label: 'At least 1 Special character', met: /[!@#$%^&*(),.?":{}|<>]/.test(password) },
                  ].map((criteria, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-xs text-slate-500">
                      <span className={`w-1.5 h-1.5 rounded-full ${criteria.met ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                      <span className={criteria.met ? 'text-emerald-600 dark:text-emerald-400 font-medium line-through decoration-emerald-500/20' : ''}>
                        {criteria.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isSignUp && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wider">Confirm Password</label>
                <input
                  id="auth-confirm-password-input"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>
            )}

            {!isSignUp && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
            )}

            <button
              id="auth-submit-btn"
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white font-semibold text-sm rounded-xl transition-all shadow-md shadow-indigo-600/10 flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              <LogIn className="w-4 h-4" />
              <span>{isLoading ? 'Processing beta...' : (isSignUp ? 'Create Aspirant Account' : 'Begin Your Session')}</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
              <span className="flex-shrink mx-4 text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold">Or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
            </div>

            <button
              id="google-signin-btn"
              type="button"
              disabled={isLoading}
              onClick={handleGoogleSignIn}
              className="w-full py-3 bg-white hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              <svg className="w-4 h-4 text-slate-600 dark:text-slate-400" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isLoading ? 'Connecting...' : 'Continue with Google'}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
            <button
              id="auth-toggle-mode-btn"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {isSignUp ? 'Already registered? Login here' : "First time using StudyBuddy? Sign up here"}
            </button>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500">
            <Shield className="w-3.5 h-3.5" />
            <span>Calming Workspace. Your logs are kept local & private.</span>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl relative z-10 flex flex-col md:flex-row gap-8" id="customizer-container">
          
          {/* Gen AI Validation Loop Interactive Counselor Dialog Overlay */}
          {(examValidationState === 'invalid' || examValidationState === 'interactive') && (
            <div className="absolute inset-0 bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-2xl z-50 flex flex-col items-center justify-center text-center animate-fade-in">
              <div className="w-full max-w-md space-y-6">
                <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 rounded-2xl p-6 border border-slate-100 dark:border-slate-900">
                  <div className="relative mb-2">
                    <ChibiAvatar config={getChibiConfig()} expression="concerned" size={130} />
                  </div>
                  <div className="bg-indigo-50 dark:bg-indigo-950/40 p-4 rounded-2xl text-left border border-indigo-100 dark:border-indigo-900/40 shadow-sm">
                    <p className="text-sm font-semibold text-indigo-950 dark:text-indigo-200 leading-relaxed">
                      "I couldn't identify that exam beta. Could you tell me a bit about what subjects it covers?"
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-left">Your Explanation</label>
                  <textarea
                    rows={3}
                    value={examExplanation}
                    onChange={(e) => {
                      setExamExplanation(e.target.value);
                      setExamExplanationError('');
                    }}
                    placeholder="Describe subjects, paper pattern, or structure (e.g. maths, physics, verbal aptitude)..."
                    className="w-full p-3.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
                  />
                  {examExplanationError && (
                    <p className="text-[10px] text-rose-500 text-left font-semibold">{examExplanationError}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setExamValidationState('none');
                      setTargetExam('JEE Main');
                      setCustomExam('');
                      setExamExplanation('');
                    }}
                    className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 font-bold cursor-pointer"
                  >
                    Go Back
                  </button>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleExplainExam}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <span>{isLoading ? 'Processing beta...' : 'Submit Explanation'}</span>
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Left Panel: Real-time Chibi Rendering */}
          <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 rounded-2xl p-6 border border-slate-100 dark:border-slate-900">
            <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-4">Meet Your Mascot</h2>
            <ChibiAvatar config={getChibiConfig()} expression="idle" size={200} />
            
            <div className="mt-6 w-full max-w-xs text-center relative">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wider">Select Your Target Exam</label>
              
              {/* Searchable Dropdown */}
              <div className="relative w-full text-left" id="exam-dropdown-container">
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-full flex items-center justify-between bg-white dark:bg-slate-900 px-4 py-3 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all cursor-pointer"
                >
                  <span>{targetExam || 'Select Target Exam'}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {isDropdownOpen && (
                  <div className="absolute left-0 right-0 bottom-full mb-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 max-h-56 overflow-y-auto p-1.5 space-y-1">
                    <div className="flex items-center gap-1.5 px-2 py-2 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
                      <Search className="w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search exams..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                    {['NEET', 'JEE', 'CUET', 'CAT', 'GATE', 'UPSC', 'Other']
                      .filter(opt => opt.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setTargetExam(opt);
                            setIsDropdownOpen(false);
                            setSearchQuery('');
                            if (opt !== 'Other') {
                              setCustomExam('');
                              setExamValidationState('none');
                            }
                          }}
                          className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-between font-medium cursor-pointer"
                        >
                          <span>{opt}</span>
                          {targetExam === opt && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Custom Exam Text Field */}
              {targetExam === 'Other' && (
                <div className="mt-3 w-full text-left animate-fade-in" id="custom-exam-container">
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wider">Custom Exam Name</label>
                  <input
                    type="text"
                    placeholder="e.g. GATE, SAT, GRE, Boards..."
                    value={customExam}
                    onChange={(e) => {
                      setCustomExam(e.target.value);
                      if (examValidationState !== 'none') {
                        setExamValidationState('none');
                      }
                    }}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  />
                  {examValidationState === 'validating' && (
                    <p className="text-[10px] text-indigo-500 font-semibold mt-1 animate-pulse">Checking database beta...</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Customization Options */}
          <div className="flex-[1.5] flex flex-col justify-between" id="customizer-options-panel">
            <div>
              <div className="mb-4">
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 animate-spin-slow" />
                  Step 2 of 2
                </span>
                <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">Customize Your Studying Companion</h2>
                <p className="text-xs text-slate-400 mt-1">StudyBuddy will sit on your desk and react to your writing pressure & burnout indicators.</p>
              </div>

              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-2 scrollbar-thin">
                {/* 1. Hair Style/Gender Concept */}
                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wider">Mascot Vibe</span>
                  <div className="flex gap-2" id="onboard-vibe-buttons">
                    {[
                      { key: 'neutral', label: 'Wavy Bob (Neutral)' },
                      { key: 'masculine', label: 'Spiky Crop (Masculine)' },
                      { key: 'feminine', label: 'Pigtails (Feminine)' },
                    ].map((g) => (
                      <button
                        id={`onboard-vibe-${g.key}`}
                        key={g.key}
                        onClick={() => setGender(g.key as any)}
                        className={`flex-1 py-1.5 px-2 text-xs rounded-lg border font-semibold transition-all ${
                          gender === g.key
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-500/50'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Accessories / Hats */}
                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wider">Hat / Accessory</span>
                  <div className="grid grid-cols-5 gap-1.5" id="onboard-hat-buttons">
                    {[
                      { key: 'none', label: 'None' },
                      { key: 'nerd-glasses', label: 'Glasses' },
                      { key: 'graduation-cap', label: 'Grad Cap' },
                      { key: 'headbands', label: 'Band' },
                      { key: 'flower', label: 'Flower' },
                    ].map((h) => (
                      <button
                        id={`onboard-hat-${h.key}`}
                        key={h.key}
                        onClick={() => setHat(h.key as any)}
                        className={`py-1.5 text-xs rounded-lg border font-semibold transition-all ${
                          hat === h.key
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-500/50'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Clothing Colors */}
                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wider">Outfit Color</span>
                  <div className="flex gap-2" id="onboard-outfit-colors">
                    {outfitColors.map((c) => (
                      <button
                        id={`onboard-outfit-color-${c.name.toLowerCase().replace(' ', '-')}`}
                        key={c.name}
                        onClick={() => setClothingColor(c.hex)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          clothingColor === c.hex ? 'border-slate-800 scale-110 dark:border-slate-200' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>

                {/* 4. Hair Colors */}
                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wider">Hair Color</span>
                  <div className="flex gap-2" id="onboard-hair-colors">
                    {hairColors.map((c) => (
                      <button
                        id={`onboard-hair-color-${c.name.toLowerCase()}`}
                        key={c.name}
                        onClick={() => setHairColor(c.hex)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          hairColor === c.hex ? 'border-slate-800 scale-110 dark:border-slate-200' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>

                {/* 5. Skin Tone */}
                <div>
                  <span className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wider">Skin Tone</span>
                  <div className="flex gap-2" id="onboard-skin-tones">
                    {skinTones.map((s) => (
                      <button
                        id={`onboard-skin-${s.key}`}
                        key={s.key}
                        onClick={() => setSkinColor(s.key)}
                        className={`px-3 py-1.5 text-xs rounded-lg border font-semibold transition-all flex items-center gap-1.5 ${
                          skinColor === s.key
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-500/50'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <span className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: s.hex }} />
                        <span>{s.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Bottom Row */}
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <button
                id="onboard-skip-btn"
                onClick={handleSkipCustomization}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 font-semibold cursor-pointer"
              >
                Skip Customization
              </button>

              <button
                id="onboard-finish-btn"
                onClick={handleFinishOnboarding}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <span>Enter Workspace</span>
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
