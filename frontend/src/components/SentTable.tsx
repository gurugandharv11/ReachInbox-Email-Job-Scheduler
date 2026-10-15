import React from 'react';
import { Email } from '../types';
import { Send, CheckCircle2, XCircle, ExternalLink, Mail } from 'lucide-react';

interface SentTableProps {
  emails: Email[];
  isLoading: boolean;
  onSelectEmail: (email: Email) => void;
  onOpenCompose: () => void;
}

export const SentTable: React.FC<SentTableProps> = ({
  emails,
  isLoading,
  onSelectEmail,
  onOpenCompose,
}) => {
  if (isLoading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-[#00A86B] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading sent email history...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="p-16 flex flex-col items-center justify-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
          <Send className="w-7 h-7" />
        </div>
        <h3 className="text-sm font-bold text-slate-800 mb-1">No sent emails yet</h3>
        <p className="text-xs text-slate-500 max-w-sm mb-5">
          Dispatched emails sent via Ethereal fake SMTP will appear here along with live web preview links.
        </p>
        <button
          onClick={onOpenCompose}
          className="bg-[#00A86B] hover:bg-[#00925D] text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-sm"
        >
          Compose New Email
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            <th className="py-3.5 px-6">Recipient</th>
            <th className="py-3.5 px-6">Subject</th>
            <th className="py-3.5 px-6">Sent Time</th>
            <th className="py-3.5 px-6">Ethereal Preview</th>
            <th className="py-3.5 px-6 text-right">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {emails.map((email) => {
            const sentDate = email.sentAt ? new Date(email.sentAt) : new Date(email.scheduledAt);

            return (
              <tr
                key={email.id}
                onClick={() => onSelectEmail(email)}
                className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
              >
                {/* Recipient */}
                <td className="py-4 px-6 font-semibold text-slate-900">
                  <div className="flex items-center space-x-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-[11px] shrink-0 ${
                        email.status === 'SENT'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate max-w-[200px]">{email.recipient}</span>
                  </div>
                </td>

                {/* Subject */}
                <td className="py-4 px-6 text-slate-700">
                  <div className="font-medium text-slate-800 truncate max-w-md">{email.subject}</div>
                  <p className="text-[11px] text-slate-400 truncate max-w-md mt-0.5">
                    From: {email.senderEmail}
                  </p>
                </td>

                {/* Sent Time */}
                <td className="py-4 px-6 text-slate-600 whitespace-nowrap">
                  <span>
                    {sentDate.toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    •{' '}
                    {sentDate.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </td>

                {/* Ethereal Preview Button */}
                <td
                  className="py-4 px-6 whitespace-nowrap"
                  onClick={(e) => {
                    // Prevent opening modal when clicking external preview link
                    if (email.etherealPreviewUrl) {
                      e.stopPropagation();
                    }
                  }}
                >
                  {email.etherealPreviewUrl ? (
                    <a
                      href={email.etherealPreviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-[#00A86B] hover:text-white text-slate-700 transition-colors"
                    >
                      <span>View in Ethereal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">No preview URL</span>
                  )}
                </td>

                {/* Status Badge */}
                <td className="py-4 px-6 text-right whitespace-nowrap">
                  <span
                    className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      email.status === 'SENT'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {email.status === 'SENT' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-600" />
                    )}
                    <span>{email.status}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
