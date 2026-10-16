import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { X, MessageSquare, CheckCircle2, AlertCircle, Send, Trash2, ExternalLink, Zap } from 'lucide-react';

interface SlackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SlackModal: React.FC<SlackModalProps> = ({ isOpen, onClose }) => {
  const { user, refreshUser } = useAuth();
  const [webhookUrl, setWebhookUrl] = useState('');
  const [channel, setChannel] = useState('');
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

  const handleStartOAuth = async () => {
    setOauthLoading(true);
    setMessage(null);
    try {
      const res = await api.startSlackOAuth();
      if (res.url) {
        window.location.href = res.url;
      } else {
        setMessage({ type: 'error', text: 'Backend did not return a valid Slack OAuth URL.' });
      }
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || err.message || 'Failed to start Slack OAuth authorization.',
      });
    } finally {
      setOauthLoading(false);
    }
  };

  const handleConnectWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl || !webhookUrl.startsWith('https://hooks.slack.com/')) {
      setMessage({ type: 'error', text: 'Please enter a valid Slack Incoming Webhook URL' });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      await api.connectSlackWebhook(webhookUrl, channel);
      await refreshUser();
      setMessage({
        type: 'success',
        text: 'Slack Webhook successfully connected! You will now receive live rate-limit alerts.',
      });
      setWebhookUrl('');
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await api.disconnectSlack();
      await refreshUser();
      setMessage({ type: 'success', text: 'Slack disconnected successfully.' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.error || err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleTestNotification = async () => {
    setTesting(true);
    setMessage(null);
    try {
      const res = await api.testSlack(webhookUrl || undefined);
      setMessage({
        type: 'success',
        text: res.message || 'Live test alert successfully delivered to your Slack channel!',
      });
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || err.response?.data?.error || err.message,
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#4A154B] text-white flex items-center justify-center font-bold text-sm">
              #
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Connect Slack Notifications</h3>
              <p className="text-[11px] text-slate-400">Live rate-limit alerts & deliverability notifications</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Current Status Box */}
          <div
            className={`p-4 rounded-xl border flex items-center justify-between ${
              user?.slackConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              {user?.slackConnected ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <div>
                <p className="font-bold text-xs">
                  {user?.slackConnected ? 'Slack Integration Active 🟢' : 'Slack Not Connected'}
                </p>
                <p className="text-[11px] opacity-80 mt-0.5">
                  {user?.slackConnected
                    ? `Rate-limit alerts are actively posted to channel ${user.slackChannel || '#general'}.`
                    : 'When rate limits are exceeded, jobs reschedule safely but alerts cannot be posted.'}
                </p>
              </div>
            </div>

            {user?.slackConnected && (
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={loading}
                className="flex items-center space-x-1 px-2.5 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-semibold transition-colors shrink-0"
              >
                <Trash2 className="w-3 h-3" />
                <span>Disconnect</span>
              </button>
            )}
          </div>

          {/* Feedback Message */}
          {message && (
            <div
              className={`p-3 rounded-xl border flex items-center space-x-2 ${
                message.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span className="font-medium">{message.text}</span>
            </div>
          )}

          {/* Option 1: Primary Slack OAuth v2 Flow */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-800 text-xs">Option 1: Official Slack OAuth v2 Authorization</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Authorize ReachInbox to post directly to your workspace channel via Bot Token
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleStartOAuth}
              disabled={oauthLoading}
              className="w-full flex items-center justify-center space-x-2 bg-[#4A154B] hover:bg-[#3d113e] text-white font-bold py-2.5 px-4 rounded-xl shadow-sm transition-all text-xs"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{oauthLoading ? 'Redirecting to Slack...' : 'Connect Workspace with Slack OAuth'}</span>
              <ExternalLink className="w-3.5 h-3.5 ml-1" />
            </button>
          </div>

          {/* Option 2: Slack Webhook */}
          <div className="space-y-3">
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                Option 2: Incoming Webhook
              </span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            <form onSubmit={handleConnectWebhook} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Webhook URL
                </label>
                <input
                  type="url"
                  placeholder="https://hooks.slack.com/services/T00/B00/XXXX"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B] transition-all"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Channel Name <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="#growth-alerts"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B] transition-all"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleTestNotification}
                  disabled={testing || (!user?.slackConnected && !webhookUrl)}
                  className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors disabled:opacity-50 text-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testing ? 'Sending Test...' : 'Send Live Test Message'}</span>
                </button>

                <button
                  type="submit"
                  disabled={loading || !webhookUrl}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-[#00A86B] hover:bg-[#00925D] text-white font-semibold rounded-xl transition-all shadow-sm disabled:opacity-50 text-xs"
                >
                  <span>{loading ? 'Saving...' : 'Connect Webhook'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
