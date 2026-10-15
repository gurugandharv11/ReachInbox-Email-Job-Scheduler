import React from 'react';
import { Clock, Send, AlertTriangle, ShieldCheck } from 'lucide-react';
import { EmailStats } from '../types';

interface StatCardsProps {
  stats: EmailStats;
}

export const StatCards: React.FC<StatCardsProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      {/* Scheduled Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Scheduled Queue</p>
          <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.scheduled}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Delayed in BullMQ</p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
          <Clock className="w-5 h-5" />
        </div>
      </div>

      {/* Sent Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Dispatched Emails</p>
          <h3 className="text-2xl font-black text-emerald-600 mt-1">{stats.sent}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Delivered via SMTP</p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <Send className="w-5 h-5" />
        </div>
      </div>

      {/* Failed Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Failed / Throttled</p>
          <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.failed}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Requires retry</p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5" />
        </div>
      </div>

      {/* System Health */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Queue Persistence</p>
          <h3 className="text-sm font-bold text-slate-900 mt-1 flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Redis Backed</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Crash & restart safe</p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};
