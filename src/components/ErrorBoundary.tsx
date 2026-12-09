import React from 'react';
import { firebaseProjectInfo } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error.message || '發生未預期的錯誤';
    const isQuotaError = raw.includes('Quota exceeded');
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error;
      }
    } catch {
      // keep raw message
    }
    return {
      hasError: true,
      message: friendly,
      isQuotaError,
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseProjectInfo.projectId}/firestore/databases/${firebaseProjectInfo.databaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h1 className="text-lg font-bold text-slate-900">
            {this.state.isQuotaError ? 'Firestore 每日免費額度已達上限' : '資料同步發生錯誤'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed break-words">
            {this.state.isQuotaError
              ? '目前資料庫的每日免費讀寫額度已用盡，額度將於太平洋時間午夜重置，或可前往 Firebase 主控台升級方案。'
              : `錯誤詳情：${this.state.message}`}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
            >
              重新載入頁面
            </button>
            {this.state.isQuotaError && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-sm font-medium text-teal-700 border border-teal-200 hover:bg-teal-50 rounded-lg"
              >
                前往 Firebase 主控台
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
