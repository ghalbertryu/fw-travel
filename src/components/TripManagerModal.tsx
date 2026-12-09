import React, { useRef, useState } from 'react';
import {
  Copy,
  FolderOpen,
  Link2,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Trip } from '../types/itinerary';
import { formatTripDateRange } from '../utils/itineraryUtils';

interface TripManagerModalProps {
  isOpen: boolean;
  user: User | null;
  isSigningIn: boolean;
  trips: Trip[];
  activeTrip?: Trip;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectTrip: (tripId: string) => void;
  onCreateTrip: (name: string, startDate: string, dayCount: number) => void;
  onDeleteTrip: (tripId: string) => void;
  onImportTrip: (trip: Trip) => void;
  onResetSampleTrips?: () => void;
  onGenerateInvite?: (tripId: string) => Promise<string>;
  onRevokeInvite?: (tripId: string) => Promise<void>;
  onJoinByInvite?: (code: string) => Promise<{ ok: boolean; message: string }>;
  onNotify: (message: string) => void;
}

export function TripManagerModal({
  isOpen,
  user,
  isSigningIn,
  trips,
  activeTrip,
  onClose,
  onSignIn,
  onSignOut,
  onSelectTrip,
  onCreateTrip,
  onDeleteTrip,
  onImportTrip,
  onResetSampleTrips,
  onGenerateInvite,
  onRevokeInvite,
  onJoinByInvite,
  onNotify,
}: TripManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newDayCount, setNewDayCount] = useState(3);
  const [joinCode, setJoinCode] = useState('');
  const [joinBusy, setJoinBusy] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const isCloudMode = Boolean(user);
  const isOwnerOfActive = Boolean(
    user && activeTrip && activeTrip.ownerId === user.uid
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateTrip(newName.trim(), newStartDate, newDayCount);
    setNewName('');
    setNewStartDate('');
    setNewDayCount(3);
    onNotify('已建立新旅程');
    onClose();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.days)) {
          onNotify('匯入失敗：檔案格式不正確');
          return;
        }
        onImportTrip(parsed as Trip);
        onNotify(`已匯入旅程「${parsed.name || '未命名旅程'}」`);
        onClose();
      } catch {
        onNotify('匯入失敗：無法解析 JSON 檔案');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onJoinByInvite || !joinCode.trim()) return;
    setJoinBusy(true);
    try {
      const res = await onJoinByInvite(joinCode);
      onNotify(res.message);
      if (res.ok) {
        setJoinCode('');
        onClose();
      }
    } finally {
      setJoinBusy(false);
    }
  };

  const handleGenerateInvite = async () => {
    if (!activeTrip || !onGenerateInvite) return;
    setInviteBusy(true);
    try {
      const code = await onGenerateInvite(activeTrip.id);
      if (code) {
        onNotify(`已產生邀請碼：${code}`);
      }
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCopyInviteText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onNotify(`已複製${label}`);
    } catch {
      onNotify('無法存取剪貼簿');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="trip-manager-title" className="text-lg font-bold text-slate-900">
            旅程管理與雲端協作
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-7">
          {/* Cloud Account Banner */}
          <section className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900">
                {user ? `已登入：${user.displayName || user.email}` : '目前為本機瀏覽器暫存模式'}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {user
                  ? `${user.email} · 行程已即時同步至 Firestore 雲端資料庫`
                  : '登入 Google 帳號即可將行程儲存在 Firestore，並與其他旅伴共同編輯。'}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>登出帳號</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer shrink-0 disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSigningIn ? '登入中...' : 'Google 登入同步'}</span>
              </button>
            )}
          </section>

          {/* Share & Collaborate Section (Cloud Mode) */}
          {isCloudMode && (
            <section aria-labelledby="share-collab-heading" className="space-y-4">
              <h3 id="share-collab-heading" className="text-sm font-semibold text-slate-900">
                分享與加入他人旅程
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Share Current Trip */}
                <div className="p-4 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Share2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>分享目前旅程</span>
                  </div>

                  {!activeTrip ? (
                    <p className="text-xs text-slate-500">請先建立或開啟一趟旅程。</p>
                  ) : !isOwnerOfActive ? (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      「{activeTrip.name}」是由其他旅伴建立的共同行程（目前共 {activeTrip.memberIds?.length ?? 1} 人協作）。
                    </p>
                  ) : activeTrip.inviteCode ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg">
                        <span className="font-mono tabular-nums text-sm font-bold tracking-widest text-slate-900">
                          {activeTrip.inviteCode}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyInviteText(activeTrip.inviteCode || '', '邀請碼')
                            }
                            title="複製邀請碼"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-md cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyInviteText(
                                `${window.location.origin}/?join=${activeTrip.inviteCode}`,
                                '邀請連結'
                              )
                            }
                            title="複製邀請連結"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-md cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>目前共 {activeTrip.memberIds?.length ?? 1} / 10 人</span>
                        <button
                          type="button"
                          disabled={inviteBusy}
                          onClick={() => onRevokeInvite?.(activeTrip.id)}
                          className="text-red-600 hover:underline cursor-pointer"
                        >
                          停用邀請碼
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs text-slate-500 leading-relaxed">
                        產生專屬邀請碼給旅伴，登入後即可一起編輯「{activeTrip.name}」。
                      </p>
                      <button
                        type="button"
                        disabled={inviteBusy}
                        onClick={handleGenerateInvite}
                        className="w-full py-2 px-3 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg cursor-pointer transition-colors"
                      >
                        {inviteBusy ? '產生中...' : '產生 8 碼分享邀請碼'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Join via Invite Code */}
                <form
                  onSubmit={handleJoinSubmit}
                  className="p-4 border border-slate-200 rounded-xl space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <UserPlus className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>加入其他用戶的旅程</span>
                  </div>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    maxLength={8}
                    placeholder="輸入 8 碼邀請碼（例：K9M4P2XQ）"
                    className="w-full px-3 py-2 text-sm font-mono uppercase tracking-wider text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={joinBusy || joinCode.trim().length < 8}
                    className="w-full py-2 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg cursor-pointer transition-colors"
                  >
                    {joinBusy ? '加入中...' : '加入共同編輯'}
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* Create New Trip */}
          <section aria-labelledby="new-trip-heading">
            <h3 id="new-trip-heading" className="text-sm font-semibold text-slate-900 mb-3">
              建立新旅程
            </h3>
            <form
              onSubmit={handleCreate}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label htmlFor="new-trip-name" className="block text-xs font-medium text-slate-600 mb-1">
                    旅程名稱
                  </label>
                  <input
                    id="new-trip-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="例如：京都賞楓四日遊"
                    required
                    maxLength={120}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="new-trip-date" className="block text-xs font-medium text-slate-600 mb-1">
                    出發日期（選填）
                  </label>
                  <input
                    id="new-trip-date"
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="new-trip-days" className="block text-xs font-medium text-slate-600 mb-1">
                    天數
                  </label>
                  <input
                    id="new-trip-days"
                    type="number"
                    min={1}
                    max={30}
                    value={newDayCount}
                    onChange={(e) => setNewDayCount(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>建立並開啟</span>
                </button>
              </div>
            </form>
          </section>

          {/* Existing Trips List */}
          <section aria-labelledby="saved-trips-heading">
            <div className="flex items-center justify-between mb-3">
              <h3 id="saved-trips-heading" className="text-sm font-semibold text-slate-900">
                {isCloudMode ? `雲端旅程（${trips.length}）` : `本機旅程（${trips.length}）`}
              </h3>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>匯入 JSON</span>
                </button>
              </div>
            </div>

            {trips.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                雲端尚無已儲存的旅程，請上方建立新旅程或輸入邀請碼加入。
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {trips.map((trip) => {
                  const isCurrent = trip.id === activeTrip?.id;
                  const canDelete = isCloudMode
                    ? trip.ownerId === user?.uid
                    : trips.length > 1;
                  const itemCount = trip.days.reduce((sum, d) => sum + d.items.length, 0);
                  return (
                    <div
                      key={trip.id}
                      className={`px-4 py-3.5 flex items-center justify-between gap-4 ${
                        isCurrent ? 'bg-slate-50' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {trip.name}
                          </span>
                          {isCurrent && (
                            <span className="text-xs font-medium text-teal-700 shrink-0">
                              目前開啟
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {isCurrent
                            ? `${formatTripDateRange(trip)} · 共 ${trip.days.length} 天 · ${itemCount} 個行程`
                            : trip.startDate
                            ? `出發日 ${trip.startDate}`
                            : '點擊開啟查看天數與行程'}
                          {trip.memberIds && trip.memberIds.length > 1
                            ? ` · ${trip.memberIds.length} 人協作`
                            : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTrip(trip.id);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>開啟</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTrip(trip.id);
                              onNotify(`已刪除「${trip.name}」`);
                            }}
                            aria-label={`刪除 ${trip.name}`}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reset Sample Data (Guest mode only) */}
          {!isCloudMode && onResetSampleTrips && (
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                本機模式資料保存於目前瀏覽器，登入 Google 帳號即可同步至雲端。
              </p>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-600 font-medium">確定還原預設範例？</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetSampleTrips();
                      setConfirmReset(false);
                      onNotify('已還原預設範例旅程');
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                  >
                    確定還原
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>還原預設範例</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
