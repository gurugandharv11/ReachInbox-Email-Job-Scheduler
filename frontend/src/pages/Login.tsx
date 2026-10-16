import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { ShieldCheck, Mail, Zap, Lock, AlertCircle, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const { loginWithGoogle, loginWithEmail, loginWithDemo, isLoading } = useAuth();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please enter both Email ID and Password.');
      return;
    }
    try {
      await loginWithEmail(email, password);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-4 select-none">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-grid-slate-100 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))] -z-10" />

      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#00A86B] flex items-center justify-center text-white font-extrabold text-2xl mx-auto mb-3 shadow-md">
            R
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            ReachInbox<span className="text-[#00A86B]">.ai</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Production-grade Email Job Scheduler & Outbound Engine
          </p>
        </div>

        {/* Figma Login Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 shadow-xl shadow-slate-100 space-y-6">
          <div className="text-center">
            <h2 className="text-xl font-bold text-slate-800">Login</h2>
            <p className="text-xs text-slate-500 mt-1">
              Sign in to manage scheduled campaigns and delivery queues
            </p>
          </div>

          {error && (
            <div className="flex items-center space-x-2 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Real Google OAuth Login */}
          <div className="flex flex-col items-center justify-center">
            {googleClientId ? (
              <div className="w-full flex justify-center">
                <GoogleLogin
                  onSuccess={(credentialResponse) => {
                    setError(null);
                    loginWithGoogle(credentialResponse).catch((err: any) => {
                      setError(err.response?.data?.error || err.message || 'Google OAuth verification failed');
                    });
                  }}
                  onError={() => setError('Google Login Prompt failed or was dismissed')}
                  useOneTap
                  theme="outline"
                  shape="rectangular"
                  size="large"
                  text="continue_with"
                />
              </div>
            ) : (
              <div className="w-full p-3 bg-amber-50 border border-amber-200 rounded-xl text-center text-amber-800 text-xs">
                <p className="font-semibold">Google Client ID not configured</p>
                <p className="text-[11px] text-amber-700 mt-0.5">
                  Set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in .env for production OAuth.
                </p>
              </div>
            )}
          </div>

          {/* Divider matching Figma */}
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-4 text-slate-400 text-xs font-medium">
              or Sign in through email
            </span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* Email / Password Form matching Figma Screen 1 */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="w-4 h-4 text-slate-400" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@email.com"
                  className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00A86B]/30 focus:border-[#00A86B] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="w-4 h-4 text-slate-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00A86B]/30 focus:border-[#00A86B] transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#00A86B] hover:bg-[#00925d] active:bg-[#007d50] text-white font-bold text-xs py-3 px-4 rounded-xl shadow-md shadow-[#00A86B]/20 transition-all flex items-center justify-center space-x-2"
            >
              <span>{isLoading ? 'Signing In...' : 'Login'}</span>
            </button>
          </form>

          {/* Quick Demo Access (for evaluation and offline dev) */}
          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={isLoading}
              onClick={async () => {
                setError(null);
                try {
                  await loginWithDemo();
                } catch (err: any) {
                  setError(err.response?.data?.error || err.message);
                }
              }}
              className="inline-flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-800 font-semibold transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Or click here for 1-Click Evaluation Login</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Production highlights */}
          <div className="pt-4 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-500">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-[#00A86B] flex-shrink-0" />
              <span>PostgreSQL & Redis BullMQ Queues</span>
            </div>
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4 text-[#00A86B] flex-shrink-0" />
              <span>Multi-worker Send Rate Limiter & Slack Alerts</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[11px] text-slate-400 mt-6">
          ReachInbox Hiring Assignment • Full-stack Email Job Scheduler
        </p>
      </div>
    </div>
  );
};
