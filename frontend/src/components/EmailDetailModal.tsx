import React from 'react';
import { Email } from '../types';
import { X, ExternalLink, Calendar, Mail, User, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface EmailDetailModalProps {
  email: Email | null;
  onClose: () => void;
}

export const EmailDetailModal: React.FC<EmailDetailModalProps> = ({ email, onClose }) => {
  if (!email) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#00A86B] flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Email Details</h3>
              <p className="text-[11px] text-slate-400">ID: {email.id}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Status & Preview Bar */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-150">
            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Status:</span>
              <span
                className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full font-bold ${
                  email.status === 'SENT'
                    ? 'bg-emerald-100 text-emerald-800'
                    : email.status === 'FAILED'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                <span>{email.status}</span>
              </span>
            </div>

            {email.etherealPreviewUrl && (
              <a
                href={email.etherealPreviewUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 bg-[#00A86B] hover:bg-[#00925D] text-white font-semibold px-3 py-1.5 rounded-lg shadow-xs transition-colors"
              >
                <span>Open in Ethereal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-1">
                From (Sender)
              </span>
              <div className="flex items-center space-x-2 text-slate-800 font-semibold truncate">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>{email.senderEmail}</span>
              </div>
            </div>

            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-1">
                To (Recipient)
              </span>
              <div className="flex items-center space-x-2 text-slate-800 font-semibold truncate">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{email.recipient}</span>
              </div>
            </div>

            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-1">
                Scheduled Time
              </span>
              <div className="flex items-center space-x-2 text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{new Date(email.scheduledAt).toLocaleString()}</span>
              </div>
            </div>

            {email.sentAt && (
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-1">
                  Delivered Time
                </span>
                <div className="flex items-center space-x-2 text-slate-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{new Date(email.sentAt).toLocaleString()}</span>
                </div>
              </div>
            )}
          </div>

          {/* Subject */}
          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-1">
              Subject
            </span>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900">
              {email.subject}
            </div>
          </div>

          {/* Body */}
          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-1">
              Email Content
            </span>
            <div
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 min-h-[140px] whitespace-pre-wrap font-sans text-xs"
              dangerouslySetInnerHTML={{ __html: email.body }}
            />
          </div>

          {/* Error Message if Failed */}
          {email.errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-2.5 text-red-800">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[11px]">Dispatch Failure</p>
                <p className="text-[11px] mt-0.5">{email.errorMessage}</p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-100 flex justify-end bg-slate-50/50">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 font-semibold rounded-xl text-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
