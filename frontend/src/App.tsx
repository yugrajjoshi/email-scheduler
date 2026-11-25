import { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { ScheduledTable } from './components/ScheduledTable';
import { SentTable } from './components/SentTable';
import { ComposeModal } from './components/ComposeModal';
import { SearchBar } from './components/SearchBar';
import { AuthPage } from './components/AuthPage';
import { useAuth } from './context/AuthContext';
import { api } from './services/api';
import { EmailJobRecord } from './types';
import { Calendar, Send, Sparkles } from 'lucide-react';

export default function App() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [scheduledEmails, setScheduledEmails] = useState<EmailJobRecord[]>([]);
  const [sentEmails, setSentEmails] = useState<EmailJobRecord[]>([]);
  const [searchResults, setSearchResults] = useState<EmailJobRecord[] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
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

  // Fetch emails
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

  // Initial fetch + auto-poll every 5 seconds for live status transitions
  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      // Background silent refresh
      Promise.all([api.getScheduledEmails(1, 100), api.getSentEmails(1, 100)])
        .then(([sRes, sentRes]) => {
          setScheduledEmails(sRes.data || []);
          setSentEmails(sentRes.data || []);
        })
        .catch(() => {});
    }, 4000);

    return () => clearInterval(interval);
  }, [loadData]);

  // Elasticsearch search debouncer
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

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Header */}
      <Header onOpenCompose={() => setComposeOpen(true)} />

      {/* Slack Banner */}
      {slackAlert === 'connected' && (
        <div className="bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 text-center shadow-xs flex items-center justify-center gap-2 animate-in slide-in-from-top-2">
          <span> Slack workspace successfully connected! Hourly rate-limit breach alerts are now active.</span>
        </div>
      )}
      {slackAlert === 'error' && (
        <div className="bg-rose-500 text-white text-xs font-semibold px-4 py-2.5 text-center shadow-xs flex items-center justify-center gap-2 animate-in slide-in-from-top-2">
          <span> Failed to authorize Slack workspace. Please verify client credentials.</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Title & Controls Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Email Dispatcher</h1>
            <p className="text-sm text-slate-500">
              Distributed task scheduler powered by BullMQ & Redis persistence
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <SearchBar
              query={searchQuery}
              onChange={setSearchQuery}
              onClear={() => {
                setSearchQuery('');
                setSearchResults(null);
              }}
            />
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-slate-200 flex items-center justify-between mb-4">
          <nav className="flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => {
                setActiveTab('scheduled');
                setSearchQuery('');
                setSearchResults(null);
              }}
              className={`py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${
                activeTab === 'scheduled' && !searchResults
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Scheduled Emails
              <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                {scheduledEmails.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('sent');
                setSearchQuery('');
                setSearchResults(null);
              }}
              className={`py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${
                activeTab === 'sent' && !searchResults
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <Send className="w-4 h-4" />
              Sent Emails
              <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                {sentEmails.length}
              </span>
            </button>
          </nav>

          {/* Elasticsearch Badge */}
          {searchResults !== null && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
              <Sparkles className="w-3.5 h-3.5" />
              Showing {searchResults.length} Elasticsearch results
            </div>
          )}
        </div>

        {/* Tables */}
        {searchResults !== null ? (
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-500 uppercase">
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
            emails={scheduledEmails}
            loading={loading}
            onRefresh={loadData}
            onComposeClick={() => setComposeOpen(true)}
          />
        ) : (
          <SentTable
            emails={sentEmails}
            loading={loading}
            onRefresh={loadData}
            onComposeClick={() => setComposeOpen(true)}
          />
        )}
      </main>

      {/* Compose Email Modal */}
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
