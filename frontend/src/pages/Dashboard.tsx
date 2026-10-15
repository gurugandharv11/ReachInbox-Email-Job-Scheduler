import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Topbar } from '../components/Topbar';
import { StatCards } from '../components/StatCards';
import { ScheduledTable } from '../components/ScheduledTable';
import { SentTable } from '../components/SentTable';
import { Compose } from './Compose';
import { EmailDetailModal } from '../components/EmailDetailModal';
import { SlackModal } from '../components/SlackModal';
import { api } from '../services/api';
import { Email, EmailStats } from '../types';

export const Dashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [scheduledEmails, setScheduledEmails] = useState<Email[]>([]);
  const [sentEmails, setSentEmails] = useState<Email[]>([]);
  const [stats, setStats] = useState<EmailStats>({ scheduled: 0, sent: 0, failed: 0, total: 0 });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchSource, setSearchSource] = useState<string | null>(null);

  // Modals
  const [isComposeOpen, setIsComposeOpen] = useState<boolean>(false);
  const [isSlackOpen, setIsSlackOpen] = useState<boolean>(false);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      const [scheduledRes, sentRes, statsRes] = await Promise.all([
        api.getScheduledEmails(),
        api.getSentEmails(),
        api.getStats(),
      ]);
      setScheduledEmails(scheduledRes.emails || []);
      setSentEmails(sentRes.emails || []);
      setStats(statsRes);
    } catch (err) {
      console.error('Failed to refresh dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial fetch + Live auto-polling every 4 seconds for real-time queue visibility
  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 4000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  // Elasticsearch search debounce
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchSource(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.searchEmails(searchQuery, activeTab === 'scheduled' ? 'SCHEDULED' : undefined);
        setSearchSource(res.source);
        if (activeTab === 'scheduled') {
          setScheduledEmails(res.emails.filter((e) => e.status === 'SCHEDULED' || e.status === 'PROCESSING'));
        } else {
          setSentEmails(res.emails.filter((e) => e.status === 'SENT' || e.status === 'FAILED'));
        }
      } catch (err) {
        console.warn('Search query error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, activeTab]);

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setSearchQuery('');
          fetchDashboardData();
        }}
        onOpenCompose={() => setIsComposeOpen(true)}
        onOpenSlackModal={() => setIsSlackOpen(true)}
        scheduledCount={stats.scheduled}
        sentCount={stats.sent}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar
          title={activeTab === 'scheduled' ? 'Scheduled Campaigns' : 'Sent Email History'}
          subtitle={
            activeTab === 'scheduled'
              ? 'Real-time BullMQ delayed jobs queued in Redis'
              : 'Delivered messages with fake SMTP Ethereal preview links'
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={fetchDashboardData}
          onOpenSlackModal={() => setIsSlackOpen(true)}
          isSearching={isSearching}
        />

        <main className="flex-1 overflow-y-auto p-8">
          {/* Top Metric Cards */}
          <StatCards stats={stats} />

          {/* Search Source Indicator (Elasticsearch vs Database) */}
          {searchQuery && (
            <div className="mb-4 flex items-center justify-between px-4 py-2 bg-slate-100 rounded-xl text-xs text-slate-600">
              <span>
                Search results for <strong className="text-slate-900">"{searchQuery}"</strong>
              </span>
              <span className="font-semibold text-slate-500">
                Source:{' '}
                <span className="text-[#00A86B] uppercase font-bold">
                  {searchSource || 'Elasticsearch'}
                </span>
              </span>
            </div>
          )}

          {/* Email Feeds / Table Container */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {activeTab === 'scheduled' ? (
              <ScheduledTable
                emails={scheduledEmails}
                isLoading={isLoading}
                onSelectEmail={setSelectedEmail}
                onOpenCompose={() => setIsComposeOpen(true)}
              />
            ) : (
              <SentTable
                emails={sentEmails}
                isLoading={isLoading}
                onSelectEmail={setSelectedEmail}
                onOpenCompose={() => setIsComposeOpen(true)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <Compose
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSuccess={fetchDashboardData}
      />

      <SlackModal
        isOpen={isSlackOpen}
        onClose={() => setIsSlackOpen(false)}
      />

      <EmailDetailModal
        email={selectedEmail}
        onClose={() => setSelectedEmail(null)}
      />
    </div>
  );
};
