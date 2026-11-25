import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { api } from '../services/api';
import { SlackStatus } from '../types';
import { LogOut, ExternalLink, MessageSquare, CheckCircle, Plus, Activity, ChevronDown } from 'lucide-react';

interface HeaderProps {
  onOpenCompose: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenCompose }) => {
  const { user, isAuthenticated, loginWithGoogle, loginAsGuest, logout } = useAuth();
  const [slackStatus, setSlackStatus] = useState<SlackStatus | null>(null);
  const [connectingSlack, setConnectingSlack] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const queueDashboardUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api')
    .replace(/\/api\/?$/, '') + '/admin/queues';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      api.getSlackStatus()
        .then(setSlackStatus)
        .catch(() => setSlackStatus(null));
    }
  }, [isAuthenticated]);

  const handleConnectSlack = async () => {
    try {
      setConnectingSlack(true);
      const url = await api.getSlackConnectUrl();
      window.location.href = url;
    } catch {
      alert('Slack OAuth credentials not configured in backend .env');
    } finally {
      setConnectingSlack(false);
    }
  };

  const handleDisconnectSlack = async () => {
    if (confirm('Disconnect Slack notifications?')) {
      await api.disconnectSlack();
      setSlackStatus({ connected: false, teamName: null, channel: null });
    }
  };

  return (
    <header className="border-b border-slate-800/80 bg-[#090b16]/85 sticky top-0 z-30 shadow-md backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white flex items-center justify-center text-[#070913] shadow-md shadow-white/5 shrink-0">
            <svg className="w-4 h-4 sm:w-5 sm:h-5 text-[#070913]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm3.2 2l5.8 4.64L17.8 7H6.2zm11.8 2.24l-5.4 4.32a1 1 0 01-1.2 0L6 9.24V17h12V9.24z"/>
            </svg>
          </div>
          <div>
            <div className="font-extrabold text-white tracking-widest flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base">
              REACHINBOX
              <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-semibold border border-indigo-500/30 hidden xs:inline-block tracking-normal font-sans">
                scheduler
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden lg:block">Scale cold outreach with BullMQ & Redis</p>
          </div>
        </div>

        <div className="hidden lg:flex items-center space-x-2">
          <a
            href={queueDashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors shadow-2xs"
            title="Inspect real-time queues, workers, delayed & failed jobs"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <Activity className="w-3.5 h-3.5 text-slate-400" />
            BullMQ Live Dashboard
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>
        </div>

        <div className="flex items-center space-x-1.5 sm:space-x-2.5">
          {isAuthenticated ? (
            <>
              <a
                href={queueDashboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="lg:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-800 hover:bg-slate-800 transition-colors"
                title="BullMQ Live Queue Monitor"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="hidden sm:inline">BullMQ</span>
              </a>

              {slackStatus?.connected ? (
                <button
                  onClick={handleDisconnectSlack}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                  title={`Connected to ${slackStatus.teamName || 'Slack'}. Click to disconnect.`}
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Slack Connected</span>
                  <span className="sm:hidden text-[11px]">Slack</span>
                </button>
              ) : (
                <button
                  onClick={handleConnectSlack}
                  disabled={connectingSlack}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:border-slate-700 transition-colors shadow-2xs cursor-pointer"
                  title="Connect Slack for instant rate-limit alerts"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Connect Slack</span>
                  <span className="sm:hidden text-[11px]">Slack</span>
                </button>
              )}

              <button
                onClick={onOpenCompose}
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-md shadow-indigo-500/20 focus:outline-hidden transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Compose New Email</span>
                <span className="sm:hidden">Compose</span>
              </button>

              <div className="relative pl-1 sm:pl-2 border-l border-slate-800" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  className="flex items-center space-x-1.5 p-1 rounded-xl hover:bg-slate-800/60 transition-colors cursor-pointer focus:outline-hidden"
                  title="Account menu"
                  aria-expanded={profileMenuOpen}
                >
                  {user?.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name || 'User'}
                      className="h-7 w-7 sm:h-8 sm:w-8 rounded-full ring-2 ring-indigo-500/40 object-cover"
                    />
                  ) : (
                    <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-200 text-xs">
                      {user?.name?.[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="hidden xl:block text-left text-xs max-w-[120px]">
                    <div className="font-semibold text-slate-200 leading-tight truncate">{user?.name || 'User'}</div>
                    <div className="text-slate-400 text-[11px] truncate">{user?.email}</div>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${profileMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-[#0f121d] rounded-2xl shadow-2xl border border-slate-800 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3.5 py-2 border-b border-slate-800">
                      <p className="text-xs font-semibold text-slate-200 truncate">{user?.name || 'User'}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                    </div>

                    <div className="p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-400" />
                        <span>Log out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => loginAsGuest()}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-800 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Continue as Guest / Demo
              </button>
              <GoogleLogin
                onSuccess={(res) => {
                  if (res.credential) loginWithGoogle(res.credential);
                }}
                onError={() => console.error('Google login failed')}
                size="medium"
                text="signin_with"
                shape="rectangular"
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
