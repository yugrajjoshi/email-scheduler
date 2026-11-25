import { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { ScheduledTable } from './components/ScheduledTable';
import { SentTable } from './components/SentTable';
import { ComposeModal } from './components/ComposeModal';
import { SearchBar } from './components/SearchBar';
import { api } from './services/api';
import { EmailJobRecord } from './types';
import { Calendar, Send, Sparkles } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [scheduledEmails, setScheduledEmails] = useState<EmailJobRecord[]>([]);
  const [sentEmails, setSentEmails] = useState<EmailJobRecord[]>([]);
  const [searchResults, setSearchResults] = useState<EmailJobRecord[] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Header */}
      <Header onOpenCompose={() => setComposeOpen(true)} />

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
