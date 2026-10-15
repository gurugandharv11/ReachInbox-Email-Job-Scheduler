import React from 'react';
import { Email } from '../types';
import { Clock, Calendar, Mail, AlertCircle } from 'lucide-react';

interface ScheduledTableProps {
  emails: Email[];
  isLoading: boolean;
  onSelectEmail: (email: Email) => void;
  onOpenCompose: () => void;
}

export const ScheduledTable: React.FC<ScheduledTableProps> = ({
  emails,
  isLoading,
  onSelectEmail,
  onOpenCompose,
}) => {
  if (isLoading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-[#00A86B] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading scheduled emails...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="p-16 flex flex-col items-center justify-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
          <Clock className="w-7 h-7" />
        </div>
        <h3 className="text-sm font-bold text-slate-800 mb-1">No scheduled emails</h3>
        <p className="text-xs text-slate-500 max-w-sm mb-5">
          You don't have any emails waiting in the BullMQ queue. Schedule a new campaign or upload leads via CSV.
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
            <th className="py-3.5 px-6">Scheduled Time</th>
            <th className="py-3.5 px-6">Rate / Delay</th>
            <th className="py-3.5 px-6 text-right">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {emails.map((email) => {
            const dateObj = new Date(email.scheduledAt);
            const isImminent = dateObj.getTime() - Date.now() < 60000 && dateObj.getTime() - Date.now() > 0;

            return (
              <tr
                key={email.id}
                onClick={() => onSelectEmail(email)}
                className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
              >
                {/* Recipient */}
                <td className="py-4 px-6 font-semibold text-slate-900">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-[#00A86B] flex items-center justify-center font-bold text-[11px] shrink-0">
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

                {/* Scheduled Time */}
                <td className="py-4 px-6 text-slate-600 whitespace-nowrap">
                  <div className="flex items-center space-x-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {dateObj.toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      •{' '}
                      {dateObj.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  {isImminent && (
                    <span className="text-[10px] text-amber-600 font-bold flex items-center space-x-1 mt-0.5">
                      <AlertCircle className="w-3 h-3" />
                      <span>Sending soon...</span>
                    </span>
                  )}
                </td>

                {/* Throttle & Hourly Limit Info */}
                <td className="py-4 px-6 text-slate-500 whitespace-nowrap text-[11px]">
                  <span>{email.delayMs ? `${email.delayMs / 1000}s delay` : 'No delay'}</span>
                  <span className="mx-1">•</span>
                  <span>{email.hourlyLimit ? `${email.hourlyLimit}/hr limit` : 'Default limit'}</span>
                </td>

                {/* Status Badge */}
                <td className="py-4 px-6 text-right whitespace-nowrap">
                  <span
                    className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      email.status === 'PROCESSING'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        email.status === 'PROCESSING' ? 'bg-amber-500 animate-ping' : 'bg-blue-500'
                      }`}
                    />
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
