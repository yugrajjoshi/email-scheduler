import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { api } from '../services/api';
import { SlackStatus } from '../types';
import { LogOut, ExternalLink, MessageSquare, CheckCircle, Plus, Activity } from 'lucide-react';

interface HeaderProps {
  onOpenCompose: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenCompose }) => {
  const { user, isAuthenticated, loginWithGoogle, loginAsGuest, logout } = useAuth();
  const [slackStatus, setSlackStatus] = useState<SlackStatus | null>(null);
  const [connectingSlack, setConnectingSlack] = useState(false);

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white font-bold text-lg shadow-sm">
            R
          </div>
          <div>
            <div className="font-bold text-slate-900 tracking-tight flex items-center gap-2 text-base">
              ReachInbox
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                Job Scheduler
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">Scale cold outreach with BullMQ & Redis</p>
          </div>
        </div>

        {/* Center / BullMQ Live Monitor Link */}
        <div className="hidden md:flex items-center space-x-2">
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
        <div className="flex items-center space-x-3">
          {isAuthenticated ? (
            <>
              {/* Slack Status / Connect */}
              {slackStatus?.connected ? (
                <button
                  onClick={handleDisconnectSlack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                  title={`Connected to ${slackStatus.teamName || 'Slack'}. Click to disconnect.`}
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  Slack Connected
                </button>
              ) : (
                <button
                  onClick={handleConnectSlack}
                  disabled={connectingSlack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors shadow-2xs"
                  title="Connect Slack for instant rate-limit breach alerts"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                  Connect Slack
                </button>
              )}

              {/* Compose CTA */}
              <button
                onClick={onOpenCompose}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Compose New Email
              </button>

              {/* User Profile */}
              <div className="flex items-center pl-2 border-l border-slate-200 space-x-2.5">
                {user?.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name || 'User'}
                    className="h-8 w-8 rounded-full ring-2 ring-indigo-500/20 object-cover"
                  />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600 text-xs">
                    {user?.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                )}
                <div className="hidden xl:block text-left text-xs">
                  <div className="font-semibold text-slate-800 leading-tight">{user?.name || 'User'}</div>
                  <div className="text-slate-400 text-[11px] truncate max-w-[130px]">{user?.email}</div>
                </div>
                <button
                  onClick={logout}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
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
