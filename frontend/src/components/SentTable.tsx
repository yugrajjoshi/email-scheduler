import React from 'react';
import { EmailJobRecord } from '../types';
import { CheckCircle2, AlertTriangle, ExternalLink, RefreshCw, Send } from 'lucide-react';

interface SentTableProps {
  emails: EmailJobRecord[];
  loading: boolean;
  onRefresh: () => void;
  onComposeClick: () => void;
}

export const SentTable: React.FC<SentTableProps> = ({
  emails,
  loading,
  onRefresh,
  onComposeClick,
}) => {
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  if (loading && emails.length === 0) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-400">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3"></div>
        <p className="text-sm">Loading sent emails...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center my-6 shadow-sm">
        <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-100">
          <Send className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900 mb-1">No sent emails yet</h3>
        <p className="text-sm text-slate-500 max-w-sm mx-auto mb-6">
          When BullMQ processes scheduled emails via Ethereal SMTP, they will show up here along with live preview links.
        </p>
        <button
          onClick={onComposeClick}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors"
        >
          + Compose New Email
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden my-4 sm:my-6">
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800 text-xs sm:text-sm">Dispatched Emails</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold">
            {emails.length}
          </span>
        </div>
        <button
          onClick={onRefresh}
          className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
          title="Refresh table"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3">Recipient</th>
              <th className="px-6 py-3">Subject</th>
              <th className="px-6 py-3">Sender</th>
              <th className="px-6 py-3">Sent Time</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Ethereal Preview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {emails.map((job) => (
              <tr key={job.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="px-6 py-4 font-medium text-slate-900 whitespace-nowrap">
                  {job.recipient}
                </td>
                <td className="px-6 py-4 text-slate-600 max-w-xs truncate" title={job.subject}>
                  {job.subject}
                </td>
                <td className="px-6 py-4 text-slate-500 text-xs whitespace-nowrap">
                  {job.senderEmail}
                </td>
                <td className="px-6 py-4 text-slate-600 whitespace-nowrap text-xs font-mono">
                  {formatDate(job.sentTime)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {job.status === 'SENT' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Sent
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200"
                      title={job.errorMessage || 'Send failure'}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Failed
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right">
                  {job.etherealPreviewUrl ? (
                    <a
                      href={job.etherealPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                      title="View real email render on Ethereal fake SMTP"
                    >
                      View Email
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-400 text-xs">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile / Tablet Responsive Cards View */}
      <div className="block md:hidden divide-y divide-slate-100">
        {emails.map((job) => (
          <div key={job.id} className="p-4 space-y-2.5 hover:bg-slate-50/50 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-slate-900 text-sm truncate max-w-[210px] sm:max-w-xs">
                {job.recipient}
              </div>
              <div className="shrink-0">
                {job.status === 'SENT' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" />
                    Sent
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                    <AlertTriangle className="w-3 h-3" />
                    Failed
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-700 font-medium line-clamp-1">{job.subject}</p>

            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
              <span className="font-mono text-slate-600">Dispatched: {formatDate(job.sentTime)}</span>
              <span>•</span>
              <span className="truncate">From: {job.senderEmail}</span>
            </div>

            {job.etherealPreviewUrl && (
              <div className="pt-1">
                <a
                  href={job.etherealPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                >
                  View Email Preview (Ethereal SMTP)
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
