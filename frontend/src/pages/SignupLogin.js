import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  signInWithPopup,
} from 'firebase/auth';
import { auth, googleProvider } from '../utils/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { TrendingUp } from 'lucide-react';


const messages = {
  'auth/wrong-password': 'Check your email and password and try again.',
  'auth/user-not-found': 'Check your email and password and try again.',
  'auth/invalid-credential': 'Check your email and password and try again.',
  'auth/email-already-in-use': 'Try signing in or resetting your password.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/popup-blocked': 'Allow pop-ups to sign in with Google.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
  'auth/too-many-requests': 'Too many attempts. Please wait before trying again.',
  'auth/network-request-failed': 'Check your connection and try again.',
  'auth/operation-not-allowed': 'This method is unavailable. Try another sign-in method.',
  'auth/unauthorized-domain': 'Sign-in is not configured for this domain.',
};

export default function SignupLogin() {
  const location = useLocation();
  const signup = location.pathname === '/sign-up';
  const { user, loading, error, logout } = useAuth();
  const [mode, setMode] = useState('email');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const from = location.state?.from;
  if (user) return <Navigate replace to={from?.pathname?.startsWith('/') && !from.pathname.startsWith('//') ? from : '/dashboard'} />;

  function changeMode(next) {
    setNotice('');
    setMode(next);
  }

  async function run(action) {
    if (busy || loading) return;
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (e) {
      setNotice(messages[e.code] || 'Unable to complete this request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = fields.get('email')?.trim();
    run(async () => {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email);
        setNotice('If an account exists, check your inbox for a reset link.');
      } else {
        const signIn = signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
        await signIn(auth, email, fields.get('password'));
      }
    });
  }

  const title = mode === 'reset' ? 'Reset password' : signup ? 'Create account' : 'Sign in';
  return (
    <main className="public-shell grid place-items-center px-4 py-8">
      <section className="w-full max-w-sm rounded-3xl border bg-card p-5 sm:p-8 shadow-xl" data-testid="auth-card">
        <Link to="/" className="inline-flex items-center gap-2 font-bold"><TrendingUp className="text-primary" /> TradeTrack Pro</Link>
        <h1 className="my-6 text-3xl font-bold">{title}</h1>
        {error ? <div role="alert" className="space-y-4">
          <p>{error}</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
          <Button variant="ghost" onClick={logout}>Sign out</Button>
        </div> : <>
          <fieldset disabled={busy || loading} className="min-w-0 space-y-4">
            {mode !== 'reset' && <>
              <Button className="w-full h-11" variant="outline" onClick={() => run(() => signInWithPopup(auth, googleProvider))}>Continue with Google</Button>
              <p className="text-center text-xs text-muted-foreground">or continue with email</p>
            </>}
            <form key={mode + location.pathname} className="space-y-4" onSubmit={submit}>
                <label className="block text-sm">Email address<Input name="email" type="email" autoComplete="email" required className="mt-2 h-11" /></label>
                {mode !== 'reset' && <label className="block text-sm">Password<Input name="password" type="password" required minLength={signup ? 8 : undefined}
                  placeholder={signup ? 'At least 8 characters' : ''} autoComplete={signup ? 'new-password' : 'current-password'} className="mt-2 h-11" /></label>}
              <Button className="h-11 w-full bg-indigo-600 text-white hover:bg-indigo-700" type="submit">
                {busy || loading ? 'Please wait…' : mode === 'reset' ? 'Send reset link' : title}
              </Button>
            </form>
            {!signup && <button className="text-sm underline" onClick={() => changeMode(mode === 'reset' ? 'email' : 'reset')}>{mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}</button>}
          </fieldset>
          <p role="status" className="text-sm my-3">{notice}</p>
          <Link className="text-sm font-semibold underline" to={signup ? '/sign-in' : '/sign-up'} state={location.state} onClick={() => changeMode('email')}>
            {signup ? 'Already have an account? Sign in' : 'New here? Create account'}
          </Link>
          <Link className="block mt-4 text-sm text-muted-foreground underline" to="/demo">Explore a sample dashboard</Link>
        </>}
      </section>
    </main>
  );
}
