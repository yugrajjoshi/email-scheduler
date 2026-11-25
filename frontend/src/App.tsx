import { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from './components/Header';
import { ScheduledTable } from './components/ScheduledTable';
import { SentTable } from './components/SentTable';
import { ComposeModal } from './components/ComposeModal';
import { SearchBar } from './components/SearchBar';
import { AuthPage } from './components/AuthPage';
import { useAuth } from './context/AuthContext';
import { api } from './services/api';
import { EmailJobRecord } from './types';
import { Calendar, Send, Sparkles, Clock, CheckCircle2, ShieldAlert, Layers, X } from 'lucide-react';

export default function App() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [scheduledEmails, setScheduledEmails] = useState<EmailJobRecord[]>([]);
  const [sentEmails, setSentEmails] = useState<EmailJobRecord[]>([]);
  const [searchResults, setSearchResults] = useState<EmailJobRecord[] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCampaign, setSelectedCampaign] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [slackAlert, setSlackAlert] = useState<'connected' | 'error' | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('slack') === 'connected') return 'connected';
    if (params.get('slack') === 'error') return 'error';
    return null;
  });

  useEffect(() => {
    if (slackAlert) {
      const timer = setTimeout(() => {
        setSlackAlert(null);
        window.history.replaceState({}, document.title, window.location.pathname);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [slackAlert]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [scheduledRes, sentRes] = await Promise.all([
        api.getScheduledEmails(1, 100),
        api.getSentEmails(1, 100),
      ]);
      setScheduledEmails(scheduledRes.data || []);
      setSentEmails(sentRes.data || []);
    } catch (err) {
      console.error('Failed to load email jobs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll queue and sent tables every 4 seconds
  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      Promise.all([api.getScheduledEmails(1, 100), api.getSentEmails(1, 100)])
        .then(([sRes, sentRes]) => {
          setScheduledEmails(sRes.data || []);
          setSentEmails(sentRes.data || []);
        })
        .catch(() => {});
    }, 4000);

    return () => clearInterval(interval);
  }, [loadData]);

  // Debounce Elasticsearch search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await api.searchEmails(searchQuery);
        setSearchResults(res.hits || []);
      } catch (err) {
        console.warn('Elasticsearch search error:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Group emails by campaign subject
  const activeList = activeTab === 'scheduled' ? scheduledEmails : sentEmails;

  const uniqueCampaigns = useMemo(() => {
    const counts = new Map<string, number>();
    for (const email of activeList) {
      const key = email.subject?.trim() || 'Untitled Campaign';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([subject, count]) => ({ subject, count }));
  }, [activeList]);

  const filteredScheduled = useMemo(() => {
    if (selectedCampaign === 'all') return scheduledEmails;
    return scheduledEmails.filter((e) => (e.subject?.trim() || 'Untitled Campaign') === selectedCampaign);
  }, [scheduledEmails, selectedCampaign]);

  const filteredSent = useMemo(() => {
    if (selectedCampaign === 'all') return sentEmails;
    return sentEmails.filter((e) => (e.subject?.trim() || 'Untitled Campaign') === selectedCampaign);
  }, [sentEmails, selectedCampaign]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070913] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-[#070913] text-slate-100 flex flex-col font-sans relative overflow-x-hidden selection:bg-indigo-500/30 selection:text-indigo-200">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-b from-indigo-600/15 via-purple-600/5 to-transparent blur-3xl pointer-events-none -z-10" />

      <Header onOpenCompose={() => setComposeOpen(true)} />

      {slackAlert === 'connected' && (
        <div className="bg-emerald-500/20 border-b border-emerald-500/30 text-emerald-300 text-xs font-semibold px-4 py-2.5 text-center shadow-xs flex items-center justify-center gap-2 animate-in slide-in-from-top-2">
          <span>Slack workspace connected. Hourly rate limit alerts active.</span>
        </div>
      )}
      {slackAlert === 'error' && (
        <div className="bg-rose-500/20 border-b border-rose-500/30 text-rose-300 text-xs font-semibold px-4 py-2.5 text-center shadow-xs flex items-center justify-center gap-2 animate-in slide-in-from-top-2">
          <span>Failed to authorize Slack workspace. Please check client credentials.</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Email Dispatcher
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Distributed task scheduler powered by BullMQ & Redis persistence
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            {uniqueCampaigns.length > 1 && !searchResults && (
              <div className="relative">
                <select
                  value={selectedCampaign}
                  onChange={(e) => setSelectedCampaign(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 text-xs font-medium bg-[#0f121d] text-slate-200 border border-slate-800 rounded-xl focus:outline-hidden focus:border-indigo-500 shadow-2xs cursor-pointer truncate max-w-xs"
                  title="Filter by campaign subject"
                >
                  <option value="all">All Campaigns ({activeList.length})</option>
                  {uniqueCampaigns.map(({ subject, count }) => (
                    <option key={subject} value={subject}>
                      {subject.length > 28 ? subject.slice(0, 28) + '...' : subject} ({count})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="w-full sm:w-64 md:w-80">
              <SearchBar
                query={searchQuery}
                onChange={(q) => {
                  setSearchQuery(q);
                  if (q) setSelectedCampaign('all');
                }}
                onClear={() => {
                  setSearchQuery('');
                  setSearchResults(null);
                }}
              />
            </div>
          </div>
        </div>

        {selectedCampaign !== 'all' && !searchResults && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 self-start mb-4">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span>Campaign: <strong className="text-white">{selectedCampaign}</strong> ({activeTab === 'scheduled' ? filteredScheduled.length : filteredSent.length} emails)</span>
            <button
              onClick={() => setSelectedCampaign('all')}
              className="ml-1 text-slate-400 hover:text-white cursor-pointer"
              title="Clear campaign filter"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
          <div className="bg-[#0f121d]/90 border border-slate-800/80 rounded-xl p-4 shadow-xl backdrop-blur-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Scheduled Queue</p>
              <h3 className="text-2xl font-bold text-indigo-400 mt-1">{scheduledEmails.length}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">BullMQ delayed state</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-[#0f121d]/90 border border-slate-800/80 rounded-xl p-4 shadow-xl backdrop-blur-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Dispatched Emails</p>
              <h3 className="text-2xl font-bold text-emerald-400 mt-1">{sentEmails.length}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Delivered via SMTP</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-[#0f121d]/90 border border-slate-800/80 rounded-xl p-4 shadow-xl backdrop-blur-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rate Limiting</p>
              <h3 className="text-2xl font-bold text-purple-400 mt-1">
                {scheduledEmails.filter((e) => e.status === 'DELAYED').length}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Delayed to next hour</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <nav className="flex space-x-4 sm:space-x-8" aria-label="Tabs">
            <button
              onClick={() => {
                setActiveTab('scheduled');
                setSearchQuery('');
                setSearchResults(null);
                setSelectedCampaign('all');
              }}
              className={`py-2.5 sm:py-3 px-1 border-b-2 font-medium text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                activeTab === 'scheduled' && !searchResults
                  ? 'border-indigo-400 text-indigo-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Scheduled Emails
              <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700/60">
                {scheduledEmails.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('sent');
                setSearchQuery('');
                setSearchResults(null);
                setSelectedCampaign('all');
              }}
              className={`py-2.5 sm:py-3 px-1 border-b-2 font-medium text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                activeTab === 'sent' && !searchResults
                  ? 'border-indigo-400 text-indigo-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Send className="w-4 h-4" />
              Sent Emails
              <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700/60">
                {sentEmails.length}
              </span>
            </button>
          </nav>

          {searchResults !== null && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 bg-indigo-500/15 px-3 py-1 rounded-full border border-indigo-500/30 self-start sm:self-auto">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Showing {searchResults.length} Elasticsearch results
            </div>
          )}
        </div>

        {searchResults !== null ? (
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Elasticsearch Hits for "{searchQuery}"
            </div>
            <ScheduledTable
              emails={searchResults}
              loading={loading}
              onRefresh={loadData}
              onComposeClick={() => setComposeOpen(true)}
            />
          </div>
        ) : activeTab === 'scheduled' ? (
          <ScheduledTable
            emails={filteredScheduled}
            loading={loading}
            onRefresh={loadData}
            onComposeClick={() => setComposeOpen(true)}
          />
        ) : (
          <SentTable
            emails={filteredSent}
            loading={loading}
            onRefresh={loadData}
            onComposeClick={() => setComposeOpen(true)}
          />
        )}
      </main>

      <ComposeModal
        isOpen={composeOpen}
        onClose={() => setComposeOpen(false)}
        onSuccess={() => {
          loadData();
          setActiveTab('scheduled');
        }}
      />
    </div>
  );
}
