import React from 'react';
import { useAuth } from '../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { Zap, ShieldCheck, Mail, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const { loginWithGoogle, loginWithDemo, isLoading } = useAuth();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-4 select-none">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-grid-slate-100 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))] -z-10" />

      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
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

        {/* Login Card */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 shadow-xl shadow-slate-100/80 space-y-6">
          <div className="space-y-1 text-center">
            <h2 className="text-lg font-bold text-slate-800">Sign in to your account</h2>
            <p className="text-xs text-slate-500">
              Manage your persistent scheduling queues and live dispatches
            </p>
          </div>

          {/* Real Google OAuth Login */}
          <div className="flex flex-col items-center justify-center pt-2">
            {googleClientId ? (
              <div className="w-full flex justify-center">
                <GoogleLogin
                  onSuccess={(credentialResponse) => loginWithGoogle(credentialResponse)}
                  onError={() => console.error('Google Login Failed')}
                  useOneTap
                  theme="outline"
                  shape="rectangular"
                  size="large"
                  text="continue_with"
                />
              </div>
            ) : (
              <div className="w-full p-3 bg-amber-50 border border-amber-200 rounded-xl text-center text-amber-800 text-xs mb-3">
                <p className="font-semibold">Google Client ID not configured</p>
                <p className="text-[11px] text-amber-700 mt-0.5">
                  Set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in frontend/.env for production OAuth.
                </p>
              </div>
            )}
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-4 text-slate-400 text-[11px] font-bold uppercase tracking-wider">
              Or Instant Demo Access
            </span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* One-Click Demo Login */}
          <button
            type="button"
            disabled={isLoading}
            onClick={loginWithDemo}
            className="w-full flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 px-4 rounded-xl shadow-sm transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>Sign In as Demo Lead (Gandharv Kumar)</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </button>

          {/* Features Checklist */}
          <div className="pt-4 border-t border-slate-100 space-y-2 text-[11px] text-slate-500">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-[#00A86B]" />
              <span>BullMQ Delayed Queues (Persistent Redis Timers)</span>
            </div>
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4 text-[#00A86B]" />
              <span>Multi-sender Ethereal Fake SMTP Dispatch</span>
            </div>
            <div className="flex items-center space-x-2">
              <Zap className="w-4 h-4 text-[#00A86B]" />
              <span>Hourly Rate Limiting with Live Slack Alert</span>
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
