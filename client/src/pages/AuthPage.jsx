import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Compass, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage() {
  const { user, authConfig, login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from || '/workspace';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (user) {
      navigate(destination, { replace: true });
    }
  }, [user, destination, navigate]);

  // Load Google Identity Services button when GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!authConfig?.googleEnabled || !authConfig?.googleClientId || !googleBtnRef.current) {
      return;
    }

    let cancelled = false;

    function initGoogleButton() {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (response) => {
          try {
            setError('');
            setSubmitting(true);
            await loginWithGoogle(response.credential);
            navigate(destination, { replace: true });
          } catch (err) {
            setError(err.message || 'Google Sign-In failed.');
          } finally {
            setSubmitting(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: mode === 'register' ? 'signup_with' : 'signin_with',
        width: 360,
      });
    }

    if (window.google?.accounts?.id) {
      initGoogleButton();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogleButton;
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [authConfig, mode, destination, loginWithGoogle, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount(demoEmail, demoPassword) {
    setMode('login');
    setError('');
    setEmail(demoEmail);
    setPassword(demoPassword);
  }

  return (
    <div className="max-w-[1040px] mx-auto px-6 py-14 lg:py-20 animate-reveal">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left editorial intro */}
        <div className="lg:col-span-5 space-y-6 pt-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white border border-[#E5E2D9] rounded-full text-[12px] text-[#5C5B57]">
            <Lock className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>Protected Case Access</span>
          </div>

          <h1 className="text-[36px] sm:text-[42px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#151514]">
            Sign in to{' '}
            <span className="font-editorial italic font-normal text-[#1D4ED8]">
              manage your cases.
            </span>
          </h1>

          <p className="text-[15px] leading-[1.6] text-[#5C5B57]">
            Your lost and found reports, sealed verification clues, and recovery handovers are
            securely tied to your account.
          </p>

          <div className="bg-white border border-[#E5E2D9] p-5 space-y-3">
            <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8]">
              CAMPUS DEMO ACCOUNTS (TESTING)
            </p>
            <p className="text-[12px] text-[#5C5B57]">
              Prefill a seeded campus account or register your own new account on the right.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('maya.lin@campus.edu', 'FindoraDemo123!')}
                className="text-left px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E5E2D9] hover:border-[#151514] text-[12px] transition-colors cursor-pointer"
              >
                <span className="font-semibold text-[#151514] block">
                  Maya Lin (Student Claimant)
                </span>
                <span className="font-mono-code text-[#5C5B57]">maya.lin@campus.edu</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('coordinator@campus.edu', 'Coordinator123!')}
                className="text-left px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E5E2D9] hover:border-[#151514] text-[12px] transition-colors cursor-pointer"
              >
                <span className="font-semibold text-[#151514] block">
                  Campus Recovery Desk (Coordinator)
                </span>
                <span className="font-mono-code text-[#5C5B57]">coordinator@campus.edu</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-7 bg-white border border-[#E5E2D9] p-7 sm:p-9 space-y-6">
          <div className="grid grid-cols-2 border border-[#E5E2D9] bg-[#FAF9F6] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-[#151514] text-[#FAF9F6]' : 'text-[#5C5B57]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-[#151514] text-[#FAF9F6]' : 'text-[#5C5B57]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
                Password {mode === 'register' ? '(min. 8 characters) *' : '*'}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#151514] text-[#FAF9F6] text-[14px] font-medium hover:bg-[#1D4ED8] disabled:opacity-60 rounded-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E5E2D9]" />
            </div>
            <div className="relative flex justify-center text-[11px] font-mono-code uppercase">
              <span className="bg-white px-3 text-[#8C8A83]">Or continue with Google</span>
            </div>
          </div>

          {authConfig?.googleEnabled ? (
            <div className="flex justify-center" ref={googleBtnRef} />
          ) : (
            <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E2D9] text-[12px] text-[#5C5B57] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#151514]">Google OAuth Setup Required</p>
                <p className="mt-0.5">
                  Add <code className="font-mono-code">GOOGLE_CLIENT_ID</code> in{' '}
                  <code className="font-mono-code">.env</code> to enable Google Sign-In &amp;
                  Sign-Up.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
