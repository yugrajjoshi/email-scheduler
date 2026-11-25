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
    <header className="border-b border-slate-200/80 bg-white sticky top-0 z-30 shadow-xs backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white font-bold text-base sm:text-lg shadow-sm">
            R
          </div>
          <div>
            <div className="font-bold text-slate-900 tracking-tight flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base">
              ReachInbox
              <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100 hidden xs:inline-block">
                Scheduler
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden lg:block">Scale cold outreach with BullMQ & Redis</p>
          </div>
        </div>

        {/* Center / BullMQ Live Monitor Link */}
        <div className="hidden lg:flex items-center space-x-2">
          <a
            href="http://localhost:5000/admin/queues"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors shadow-2xs"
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

        {/* Right Actions */}
        <div className="flex items-center space-x-1.5 sm:space-x-2.5">
          {isAuthenticated ? (
            <>
              {/* BullMQ Icon Link on Mobile/Tablet */}
              <a
                href="http://localhost:5000/admin/queues"
                target="_blank"
                rel="noopener noreferrer"
                className="lg:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
                title="BullMQ Live Queue Monitor"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="hidden sm:inline">BullMQ</span>
              </a>

              {/* Slack Status / Connect */}
              {slackStatus?.connected ? (
                <button
                  onClick={handleDisconnectSlack}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                  title={`Connected to ${slackStatus.teamName || 'Slack'}. Click to disconnect.`}
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Slack Connected</span>
                  <span className="sm:hidden text-[11px]">Slack</span>
                </button>
              ) : (
                <button
                  onClick={handleConnectSlack}
                  disabled={connectingSlack}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  title="Connect Slack for instant rate-limit breach alerts"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Connect Slack</span>
                  <span className="sm:hidden text-[11px]">Slack</span>
                </button>
              )}

              {/* Compose CTA */}
              <button
                onClick={onOpenCompose}
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Compose New Email</span>
                <span className="sm:hidden">Compose</span>
              </button>

              {/* Clickable User Profile with Dropdown */}
              <div className="relative pl-1 sm:pl-2 border-l border-slate-200" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  className="flex items-center space-x-1.5 p-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer focus:outline-hidden"
                  title="Account menu"
                  aria-expanded={profileMenuOpen}
                >
                  {user?.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name || 'User'}
                      className="h-7 w-7 sm:h-8 sm:w-8 rounded-full ring-2 ring-indigo-500/20 object-cover"
                    />
                  ) : (
                    <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600 text-xs">
                      {user?.name?.[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="hidden xl:block text-left text-xs max-w-[120px]">
                    <div className="font-semibold text-slate-800 leading-tight truncate">{user?.name || 'User'}</div>
                    <div className="text-slate-400 text-[11px] truncate">{user?.email}</div>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${profileMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown Menu with Logout */}
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-xs font-semibold text-slate-800 truncate">{user?.name || 'User'}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                    </div>

                    <div className="p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-500" />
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
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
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
