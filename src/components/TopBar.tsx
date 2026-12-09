import { Plus } from 'lucide-react';
import type { User } from 'firebase/auth';

interface TopBarProps {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  hasActiveDay: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenTripManager: () => void;
  onOpenAiSuggestions: () => void;
  onCopyPlainText: () => void;
  onExportJson: () => void;
  onAddNewItem: () => void;
}

export function TopBar({
  user,
  authReady,
  isSigningIn,
  hasActiveDay,
  onSignIn,
  onSignOut,
  onOpenTripManager,
  onOpenAiSuggestions,
  onCopyPlainText,
  onExportJson,
  onAddNewItem,
}: TopBarProps) {
  const userLabel = user?.displayName || user?.email?.split('@')[0] || '已登入';

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <div className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          旅途誌
        </div>

        {/* Zone 2: Clean text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={onOpenTripManager}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-sm"
          >
            管理與分享
          </button>
          {hasActiveDay && (
            <>
              <button
                type="button"
                onClick={onOpenAiSuggestions}
                className="text-teal-700 hover:text-teal-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-sm"
              >
                AI 行程建議
              </button>
              <button
                type="button"
                onClick={onCopyPlainText}
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-sm"
              >
                複製文字行程
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-sm"
              >
                匯出備份
              </button>
            </>
          )}
          {authReady && (
            user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`目前登入帳號：${user.email || userLabel}（點擊登出）`}
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 max-w-[200px] truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-sm"
              >
                {userLabel} · 登出
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="text-teal-700 hover:text-teal-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-sm"
              >
                {isSigningIn ? '登入中...' : 'Google 登入同步'}
              </button>
            )
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {hasActiveDay ? (
            <button
              type="button"
              onClick={onAddNewItem}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 active:bg-teal-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>新增項目</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTripManager}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 active:bg-teal-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>建立新旅程</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
