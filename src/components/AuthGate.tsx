import React, { useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { ShieldAlert, LogIn, LogOut, CheckCircle2 } from 'lucide-react';
import { ALLOWED_TEACHER_EMAILS } from '../constants';
import { auth, googleProvider } from '../firebase';
import { isAllowedTeacherEmail } from '../utils/formatting';

interface AuthGateProps {
  user: User | null;
  authLoading: boolean;
}

export const AuthGate: React.FC<AuthGateProps> = ({ user, authLoading }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete sign-in.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-6">
        <div className="bg-neutral-950 border border-yellow-400/30 rounded-2xl px-8 py-6 text-center space-y-3">
          <img
            src="./assets/aistudio/images_8270e23a.jpg"
            alt="Heights Tigers logo"
            className="w-12 h-12 rounded-full object-cover bg-white ring-2 ring-yellow-400 mx-auto"
          />
          <p className="text-sm font-semibold text-neutral-300">Checking teacher access...</p>
        </div>
      </div>
    );
  }

  const isSignedInUnauthorized =
    user !== null && (!isAllowedTeacherEmail(user.email) || !user.emailVerified);

  return (
    <div className="min-h-screen bg-black text-neutral-100 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-neutral-950 border border-yellow-400/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-4">
          <img
            src="./assets/aistudio/images_8270e23a.jpg"
            alt="Heights Tigers logo"
            className="w-14 h-14 rounded-full object-cover bg-white ring-2 ring-yellow-400 shadow-lg shrink-0"
          />
          <div>
            <p className="text-xs font-bold text-yellow-400 tracking-wide">
              Heights High Tigers
            </p>
            <h1 className="text-2xl font-black text-white leading-tight">
              CHUH Tiger Classroom Assistant
            </h1>
          </div>
        </div>

        {isSignedInUnauthorized ? (
          <div className="bg-rose-950/50 border border-rose-500/40 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Access Restricted</span>
            </div>
            <p className="text-xs text-neutral-200 leading-relaxed">
              Signed in as <span className="font-mono font-bold text-white">{user.email}</span>
              {!user.emailVerified ? ' (email not verified)' : ''}. Only authorized CHUH co-teachers
              can access this classroom workspace.
            </p>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs rounded-xl border border-neutral-700 flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out &amp; Switch Account</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-neutral-300 leading-relaxed">
              Sign in with your school Google account to monitor live bathroom passes, pass counts,
              and random color groups together in real time.
            </p>

            <div className="bg-black border border-neutral-800 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-yellow-400">Authorized Co-Teachers</p>
              <ul className="space-y-1.5 text-xs text-neutral-300 font-mono">
                {ALLOWED_TEACHER_EMAILS.map((email) => (
                  <li key={email} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{email}</span>
                  </li>
                ))}
              </ul>
            </div>

            {authError && (
              <div className="bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-3 px-5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-60 text-black font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
