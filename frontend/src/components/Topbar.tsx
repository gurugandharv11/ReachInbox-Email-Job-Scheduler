import React from 'react';
import { Search, RotateCw, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface TopbarProps {
  title: string;
  subtitle: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onOpenSlackModal: () => void;
  isSearching?: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({
  title,
  subtitle,
  searchQuery,
  onSearchChange,
  onRefresh,
  onOpenSlackModal,
  isSearching,
}) => {
  const { user } = useAuth();

  return (
    <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h2>
        <p className="text-xs text-slate-500 font-medium">{subtitle}</p>
      </div>

      <div className="flex items-center space-x-4">
        {/* Elasticsearch Search Bar */}
        <div className="relative w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search emails by subject, recipient, body..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B] transition-all"
          />
          {isSearching && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <span className="w-3.5 h-3.5 border-2 border-[#00A86B] border-t-transparent rounded-full animate-spin inline-block" />
            </div>
          )}
        </div>

        {/* Refresh */}
        <button
          onClick={onRefresh}
          title="Refresh emails"
          className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        {/* Slack Status / Connect Button */}
        <button
          onClick={onOpenSlackModal}
          className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
            user?.slackConnected
              ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 text-[#E01E5A]" />
          <span>{user?.slackConnected ? 'Slack Connected' : 'Connect Slack'}</span>
        </button>
      </div>
    </header>
  );
};
