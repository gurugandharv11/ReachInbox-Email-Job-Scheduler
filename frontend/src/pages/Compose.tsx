import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { Sender } from '../types';
import {
  X,
  Upload,
  Calendar,
  Clock,
  Send,
  AlertCircle,
  CheckCircle2,
  FileText,
  Trash2,
  Sparkles,
} from 'lucide-react';

interface ComposeProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const Compose: React.FC<ComposeProps> = ({ isOpen, onClose, onSuccess }) => {
  const [senders, setSenders] = useState<Sender[]>([]);
  const [selectedSender, setSelectedSender] = useState<string>('');
  const [recipientInput, setRecipientInput] = useState<string>('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [detectedCount, setDetectedCount] = useState<number | null>(null);
  const [subject, setSubject] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [delaySeconds, setDelaySeconds] = useState<number>(2);
  const [hourlyLimit, setHourlyLimit] = useState<number>(50);

  // Scheduling date/time
  const [scheduleType, setScheduleType] = useState<'now' | 'custom'>('now');
  const [scheduleDate, setScheduleDate] = useState<string>('');
  const [scheduleTime, setScheduleTime] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      api.getSenders().then((res) => {
        if (res.senders && res.senders.length > 0) {
          setSenders(res.senders);
          const defaultSender = res.senders.find((s) => s.isDefault) || res.senders[0];
          setSelectedSender(defaultSender.email);
        }
      });
      // Set default tomorrow date
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setScheduleDate(tomorrow.toISOString().split('T')[0]);
      setScheduleTime('10:00');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddRecipient = () => {
    if (!recipientInput.trim()) return;
    const emails = recipientInput
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

    if (emails.length === 0) {
      setError('Please enter valid email addresses');
      return;
    }

    setRecipients((prev) => Array.from(new Set([...prev, ...emails])));
    setRecipientInput('');
    setError(null);
  };

  const handleRemoveRecipient = (emailToRemove: string) => {
    setRecipients((prev) => prev.filter((e) => e !== emailToRemove));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFile(file);
    setError(null);
    try {
      const res = await api.parseCsv(file);
      setDetectedCount(res.count);
      setRecipients((prev) => Array.from(new Set([...prev, ...res.emails])));
    } catch (err: any) {
      setError('Failed to parse leads file: ' + (err.response?.data?.error || err.message));
    }
  };

  const handlePredefinedTime = (type: 'tomorrow-10' | 'tomorrow-14' | 'monday-10') => {
    setScheduleType('custom');
    const target = new Date();
    if (type === 'tomorrow-10') {
      target.setDate(target.getDate() + 1);
      setScheduleDate(target.toISOString().split('T')[0]);
      setScheduleTime('10:00');
    } else if (type === 'tomorrow-14') {
      target.setDate(target.getDate() + 1);
      setScheduleDate(target.toISOString().split('T')[0]);
      setScheduleTime('14:00');
    } else if (type === 'monday-10') {
      const day = target.getDay();
      const diff = target.getDate() + ((1 + 7 - day) % 7 || 7);
      target.setDate(diff);
      setScheduleDate(target.toISOString().split('T')[0]);
      setScheduleTime('10:00');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recipients.length === 0) {
      setError('Please provide at least one recipient email address or upload a CSV file.');
      return;
    }
    if (!subject.trim()) {
      setError('Email Subject is required.');
      return;
    }
    if (!body.trim()) {
      setError('Email Body content is required.');
      return;
    }

    let calculatedStartTime: string | undefined = undefined;
    if (scheduleType === 'custom') {
      if (!scheduleDate || !scheduleTime) {
        setError('Please select both date and time for custom scheduling.');
        return;
      }
      calculatedStartTime = new Date(`${scheduleDate}T${scheduleTime}`).toISOString();
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.scheduleEmails({
        senderEmail: selectedSender || undefined,
        recipients,
        subject,
        body,
        startTime: calculatedStartTime,
        delayBetweenEmailsSeconds: delaySeconds,
        hourlyLimit,
        file: uploadedFile || undefined,
      });

      setSuccessMsg(`🎉 Successfully scheduled ${res.data?.totalScheduled || recipients.length} emails!`);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to schedule campaign');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#00A86B] text-white flex items-center justify-center shadow-xs">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-900">Compose New Email Campaign</h2>
              <p className="text-[11px] text-slate-400">BullMQ Persistent Scheduling & Rate Throttling</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="font-semibold">{successMsg}</span>
            </div>
          )}

          {/* From Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">From (Sender)</label>
            {senders.length > 0 ? (
              <select
                value={selectedSender}
                onChange={(e) => setSelectedSender(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B]"
              >
                {senders.map((s) => (
                  <option key={s.id} value={s.email}>
                    {s.name} ({s.email}) {s.isDefault ? '• Default' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                disabled
                value="ReachInbox Default Ethereal SMTP"
                className="w-full px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-500"
              />
            )}
          </div>

          {/* To (Recipients) & CSV Upload */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">
                To (Recipients) <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[#00A86B] hover:text-[#00925D] font-semibold flex items-center space-x-1 hover:underline"
              >
                <Upload className="w-3 h-3" />
                <span>Upload CSV / Leads File</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {/* Input Bar */}
            <div className="flex space-x-2">
              <input
                type="text"
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddRecipient();
                  }
                }}
                placeholder="Type lead email address and press Add..."
                className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B]"
              />
              <button
                type="button"
                onClick={handleAddRecipient}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 font-semibold rounded-xl text-slate-700 transition-colors"
              >
                Add
              </button>
            </div>

            {/* CSV File Status Badge */}
            {detectedCount !== null && (
              <div className="mt-2 p-2 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 font-medium">
                <div className="flex items-center space-x-1.5">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>
                    Parsed {detectedCount} email lead{detectedCount === 1 ? '' : 's'} from file!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetectedCount(null);
                    setUploadedFile(null);
                  }}
                  className="text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Chips */}
            {recipients.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl">
                {recipients.slice(0, 30).map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700 shadow-2xs"
                  >
                    <span>{email}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRecipient(email)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {recipients.length > 30 && (
                  <span className="text-[11px] font-bold text-slate-400 self-center px-1">
                    +{recipients.length - 30} more leads
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Subject */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Scaling outbound sales for your team"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B]"
            />
          </div>

          {/* Delay & Hourly Limit Row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Delay Between Emails (seconds)
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  min="0"
                  max="300"
                  value={delaySeconds}
                  onChange={(e) => setDelaySeconds(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Provider throttle (e.g. 2s minimum delay)
              </span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Hourly Limit (emails / hr)
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Excess jobs safely rescheduled to next window
              </span>
            </div>
          </div>

          {/* Email Body */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Email Body <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={6}
              placeholder="Hi {{firstName}},&#10;&#10;I wanted to share how ReachInbox can help automate your sales pipeline..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00A86B]/20 focus:border-[#00A86B]"
            />
          </div>

          {/* Schedule Date & Time */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-[#00A86B]" />
                <span>Scheduling Strategy</span>
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setScheduleType('now')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                    scheduleType === 'now'
                      ? 'bg-[#00A86B] text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Send Now
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleType('custom')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                    scheduleType === 'custom'
                      ? 'bg-[#00A86B] text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Custom Time
                </button>
              </div>
            </div>

            {scheduleType === 'custom' && (
              <div className="pt-2 border-t border-slate-200/60 space-y-3">
                {/* Predefined Quick Buttons */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePredefinedTime('tomorrow-10')}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700"
                  >
                    Tomorrow, 10:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePredefinedTime('tomorrow-14')}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700"
                  >
                    Tomorrow, 2:00 PM
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePredefinedTime('monday-10')}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700"
                  >
                    Next Monday, 10:00 AM
                  </button>
                </div>

                {/* Custom Pickers */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Date</label>
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Time</label>
                    <input
                      type="time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 font-medium"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-600 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || recipients.length === 0}
              className="flex items-center space-x-2 px-6 py-2.5 bg-[#00A86B] hover:bg-[#00925D] text-white font-bold rounded-xl shadow-sm transition-all transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Scheduling Jobs...' : `Schedule (${recipients.length} Leads)`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
