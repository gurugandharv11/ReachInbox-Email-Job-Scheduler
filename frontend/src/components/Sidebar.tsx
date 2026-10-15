import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Clock,
  Send,
  Plus,
  Radio,
  ExternalLink,
  MessageSquare,
  LogOut,
  Layers,
} from 'lucide-react';

interface SidebarProps {
  activeTab: 'scheduled' | 'sent';
  onTabChange: (tab: 'scheduled' | 'sent') => void;
  onOpenCompose: () => void;
  onOpenSlackModal: () => void;
  scheduledCount: number;
  sentCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  onOpenCompose,
  onOpenSlackModal,
  scheduledCount,
  sentCount,
}) => {
  const { user, logout } = useAuth();
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:4000';

  return (
    <aside className="w-72 bg-white border-r border-slate-200 flex flex-col h-screen select-none shrink-0">
      {/* Brand & User Profile Header */}
      <div className="p-5 border-b border-slate-100">
        <div className="flex items-center space-x-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[#00A86B] flex items-center justify-center text-white shadow-sm font-bold">
            R
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-tight text-slate-900 leading-none">
              ReachInbox<span className="text-[#00A86B]">.ai</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-medium">Job Scheduler</p>
          </div>
        </div>

        {/* User Card */}
        <div className="flex items-center space-x-3 p-2.5 rounded-xl bg-slate-50 border border-slate-150">
          <img
            src={user?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.email || 'user'}`}
            alt={user?.name || 'User'}
            className="w-9 h-9 rounded-full object-cover border border-white shadow-xs"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold text-slate-800 truncate leading-snug">
              {user?.name || 'ReachInbox User'}
            </h2>
            <p className="text-[11px] text-slate-500 truncate">{user?.email || 'user@reachinbox.ai'}</p>
          </div>
          <button
            onClick={logout}
            title="Log out"
            className="text-slate-400 hover:text-red-500 p-1 rounded-md transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Primary Action Button: Compose */}
      <div className="p-5 pb-3">
        <button
          onClick={onOpenCompose}
          className="w-full flex items-center justify-center space-x-2 bg-[#00A86B] hover:bg-[#00925D] text-white font-semibold text-sm py-3 px-4 rounded-xl shadow-sm transition-all transform hover:-translate-y-0.5 active:translate-y-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Compose New Email</span>
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-6">
        {/* Core Nav */}
        <div>
          <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Core</p>
          <nav className="space-y-1">
            <button
              onClick={() => onTabChange('scheduled')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                activeTab === 'scheduled'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Clock
                  className={`w-4 h-4 ${activeTab === 'scheduled' ? 'text-[#00A86B]' : 'text-slate-400'}`}
                />
                <span>Scheduled Emails</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  activeTab === 'scheduled'
                    ? 'bg-[#00A86B] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {scheduledCount}
              </span>
            </button>

            <button
              onClick={() => onTabChange('sent')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                activeTab === 'sent'
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Send
                  className={`w-4 h-4 ${activeTab === 'sent' ? 'text-[#00A86B]' : 'text-slate-400'}`}
                />
                <span>Sent Emails</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  activeTab === 'sent' ? 'bg-[#00A86B] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {sentCount}
              </span>
            </button>
          </nav>
        </div>

        {/* Real-time Monitoring & Integrations */}
        <div>
          <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            System & Integrations
          </p>
          <div className="space-y-1">
            <button
              onClick={onOpenSlackModal}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              <div className="flex items-center space-x-3">
                <MessageSquare className="w-4 h-4 text-[#E01E5A]" />
                <span>Slack Alerts</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center space-x-1 ${
                  user?.slackConnected ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    user?.slackConnected ? 'bg-green-500' : 'bg-amber-500'
                  }`}
                />
                <span>{user?.slackConnected ? 'Connected' : 'Setup'}</span>
              </span>
            </button>

            <a
              href={`${apiBase}/admin/queues`}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              <div className="flex items-center space-x-3">
                <Layers className="w-4 h-4 text-purple-600" />
                <span>BullMQ Board</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center space-x-1.5">
            <Radio className="w-3 h-3 text-[#00A86B] animate-pulse" />
            <span className="font-medium text-slate-600">BullMQ Active</span>
          </div>
          <span>No Cron • Persistent</span>
        </div>
      </div>
    </aside>
  );
};
