import { useState, type FormEvent } from 'react';
import { supabase } from '../supabaceClient.js';
import { getPostLoginRoute } from '../lib/authRedirect';

interface SignUpProps {
  onAuthSuccess?: () => void | Promise<void>;
  onNavigateLogin?: () => void;
  onContinueAsGuest?: () => void;
}

export default function SignUp({
  onAuthSuccess,
  onNavigateLogin,
  onContinueAsGuest,
}: SignUpProps = {}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      const alreadyRegistered = Boolean(
        signUpError && /already registered|already exists/i.test(signUpError.message)
      );

      if (signUpError && !alreadyRegistered) {
        setError(signUpError.message);
        return;
      }

      if (!signUpError && data.session) {
        if (onAuthSuccess) {
          await onAuthSuccess();
        } else {
          window.location.href = await getPostLoginRoute('/');
        }
        return;
      }

      // Immediately attempt login (covers existing accounts and projects with Confirm email turned off)
      const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (loginData.session && !loginError) {
        if (onAuthSuccess) {
          await onAuthSuccess();
        } else {
          window.location.href = await getPostLoginRoute('/');
        }
        return;
      }

      if (loginError && /email not confirmed/i.test(loginError.message)) {
        setError(
          'Instant sign-up is blocked by Supabase. Go to Authentication → Sign In / Providers → Email, turn OFF "Confirm email", and click Save.'
        );
        return;
      }

      setError(
        loginError?.message ||
          signUpError?.message ||
          'Unable to create your account right now. Please try again.'
      );
    } catch {
      setError('Unable to create your account right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="bg-[#afa698] backdrop-blur-[18px] border border-[var(--cb-border)] w-full max-w-md rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--cb-ink)]">
            Sign up
          </h1>
          <p className="text-sm text-[#121211] border-[#827e7a]">
            Create your ClientBucket account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-xs font-medium text-[var(--cb-ink-muted)]">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)] focus:outline-none focus:ring-2 focus:ring-[var(--cb-accent)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-medium text-[var(--cb-ink-muted)]">
            Password
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
              className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)] focus:outline-none focus:ring-2 focus:ring-[var(--cb-accent)]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Sign up'}
          </button>

          {error && (
            <p className="text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          )}

          {notice && (
            <p className="text-xs font-medium text-[var(--cb-ink)]" role="status">
              {notice}
            </p>
          )}
        </form>

        <button
          type="button"
          onClick={() => {
            if (onContinueAsGuest) {
              onContinueAsGuest();
            } else {
              window.location.href = '/';
            }
          }}
          className="frosted-btn w-full px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
        >
          Continue as guest
        </button>

        <p className="text-xs text-[var(--cb-ink-muted)] text-center">
          Already have an account?{' '}
          <a
            href="/login"
            onClick={(e) => {
              if (onNavigateLogin) {
                e.preventDefault();
                onNavigateLogin();
              }
            }}
            className="font-semibold text-[var(--cb-accent)] hover:underline"
          >
            Sign in
          </a>
        </p>
      </div>
    </div>
  );
}
