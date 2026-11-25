import React from 'react';
import { EmailJobRecord } from '../types';
import { Calendar, Clock, RefreshCw } from 'lucide-react';

interface ScheduledTableProps {
  emails: EmailJobRecord[];
  loading: boolean;
  onRefresh: () => void;
  onComposeClick: () => void;
}

export const ScheduledTable: React.FC<ScheduledTableProps> = ({
  emails,
  loading,
  onRefresh,
  onComposeClick,
}) => {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SCHEDULED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5" />
            Scheduled
          </span>
        );
      case 'PROCESSING':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5" />
            Sending...
          </span>
        );
      case 'DELAYED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200" title="Rescheduled to next hour window due to rate limit">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mr-1.5" />
            Delayed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const formatDate = (dateStr: string) => {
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
        <p className="text-sm">Loading scheduled jobs...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center my-6 shadow-sm">
        <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-100">
          <Calendar className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900 mb-1">No scheduled emails</h3>
        <p className="text-sm text-slate-500 max-w-sm mx-auto mb-6">
          Schedule your first automated email outreach sequence using BullMQ delayed jobs.
        </p>
        <button
          onClick={onComposeClick}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors cursor-pointer"
        >
          + Schedule New Email
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden my-4 sm:my-6">
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800 text-xs sm:text-sm">Scheduled Queue</span>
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

      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3">Recipient</th>
              <th className="px-6 py-3">Subject</th>
              <th className="px-6 py-3">Sender</th>
              <th className="px-6 py-3">Scheduled For</th>
              <th className="px-6 py-3">Throttling</th>
              <th className="px-6 py-3">Status</th>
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
                <td className="px-6 py-4 text-slate-600 whitespace-nowrap text-xs">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatDate(job.scheduledTime)}
                  </span>
                </td>
                <td className="px-6 py-4 text-slate-500 text-xs whitespace-nowrap">
                  {job.delayMs / 1000}s delay / {job.hourlyLimit}/hr
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {getStatusBadge(job.status)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="block md:hidden divide-y divide-slate-100">
        {emails.map((job) => (
          <div key={job.id} className="p-4 space-y-2 hover:bg-slate-50/50 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-slate-900 text-sm truncate max-w-[210px] sm:max-w-xs">
                {job.recipient}
              </div>
              <div className="shrink-0">{getStatusBadge(job.status)}</div>
            </div>

            <p className="text-xs text-slate-700 font-medium line-clamp-1">{job.subject}</p>

            <div className="flex flex-wrap items-center gap-y-1 gap-x-2 text-[11px] text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                <Clock className="w-3 h-3 text-slate-400" />
                {formatDate(job.scheduledTime)}
              </span>
              <span className="text-slate-300">/</span>
              <span>{job.delayMs / 1000}s delay</span>
              <span className="text-slate-300">/</span>
              <span>{job.hourlyLimit}/hr cap</span>
            </div>

            <div className="text-[10px] text-slate-400 truncate">From: {job.senderEmail}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
