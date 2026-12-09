import { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, LogIn, Plus, UploadCloud, UserPlus } from 'lucide-react';
import { AiSuggestionsModal } from './components/AiSuggestionsModal';
import { DaysSidebar } from './components/DaysSidebar';
import { DayItineraryPane } from './components/DayItineraryPane';
import { TopBar } from './components/TopBar';
import { TripManagerModal } from './components/TripManagerModal';
import { DEFAULT_TRIPS } from './data/defaultTrips';
import { useAuth } from './hooks/useAuth';
import { useFirestoreTrips } from './hooks/useFirestoreTrips';
import { useTripsStorage } from './hooks/useTripsStorage';
import type { ItineraryItem, Trip } from './types/itinerary';
import { formatTripAsPlainText } from './utils/itineraryUtils';

interface ToastState {
  message: string;
  undoAction?: () => void;
}

export default function App() {
  const { user, authReady, isSigningIn, authError, signInWithGoogle, signOutUser } = useAuth();
  const local = useTripsStorage();
  const cloud = useFirestoreTrips(user, authReady);

  const isCloudMode = Boolean(user);

  const trips = isCloudMode ? cloud.trips : local.trips;
  const activeTrip = isCloudMode ? cloud.activeTrip : local.activeTrip;
  const activeDay = isCloudMode ? cloud.activeDay : local.activeDay;

  const [isAddingItem, setIsAddingItem] = useState(false);
  const [isTripManagerOpen, setIsTripManagerOpen] = useState(false);
  const [isAiSuggestOpen, setIsAiSuggestOpen] = useState(false);
  const [migratingLocal, setMigratingLocal] = useState(false);
  const [emptyJoinCode, setEmptyJoinCode] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const handledJoinCodeRef = useRef<string | null>(null);

  const showToast = useCallback((message: string, undoAction?: () => void) => {
    setToast({ message, undoAction });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    if (authError) {
      showToast(authError);
    }
  }, [authError, showToast]);

  // Handle ?join=CODE invite link once signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('join')?.trim().toUpperCase();
    if (!code || !/^[A-Z0-9]{8}$/.test(code)) return;
    if (handledJoinCodeRef.current === code) return;
    handledJoinCodeRef.current = code;

    void cloud.joinTripByInviteCode(code).then((res) => {
      showToast(res.message);
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, '', cleanUrl);
    });
  }, [authReady, user, cloud, showToast]);

  const selectTrip = isCloudMode ? cloud.selectTrip : local.selectTrip;
  const selectDay = isCloudMode ? cloud.selectDay : local.selectDay;
  const createTrip = isCloudMode ? cloud.createTrip : local.createTrip;
  const updateTripMeta = isCloudMode ? cloud.updateTripMeta : local.updateTripMeta;
  const deleteTrip = isCloudMode ? cloud.deleteTrip : local.deleteTrip;
  const addDay = isCloudMode ? cloud.addDay : local.addDay;
  const updateDayTitle = isCloudMode ? cloud.updateDayTitle : local.updateDayTitle;
  const deleteDay = isCloudMode ? cloud.deleteDay : local.deleteDay;
  const reorderDays = isCloudMode ? cloud.reorderDays : local.reorderDays;
  const addItem = isCloudMode ? cloud.addItem : local.addItem;
  const updateItem = isCloudMode ? cloud.updateItem : local.updateItem;
  const reorderItems = isCloudMode ? cloud.reorderItems : local.reorderItems;
  const sortDayByTime = isCloudMode ? cloud.sortDayByTime : local.sortDayByTime;
  const importTrip = isCloudMode ? cloud.importTrip : local.importTrip;

  const activeDayIndex =
    activeTrip && activeDay
      ? Math.max(0, activeTrip.days.findIndex((d) => d.id === activeDay.id))
      : 0;

  const handleCopyPlainText = async () => {
    if (!activeTrip) return;
    const text = formatTripAsPlainText(activeTrip);
    try {
      await navigator.clipboard.writeText(text);
      showToast('已複製純文字行程到剪貼簿');
    } catch {
      showToast('無法存取剪貼簿，請改用匯出備份');
    }
  };

  const handleExportJson = () => {
    if (!activeTrip) return;
    const blob = new Blob([JSON.stringify(activeTrip, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTrip.name.replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已下載 JSON 行程備份');
  };

  const handleDeleteItem = (tripId: string, dayId: string, item: ItineraryItem) => {
    if (isCloudMode) {
      const daySnapshot = activeTrip?.days.find((d) => d.id === dayId);
      const previousItems = daySnapshot ? [...daySnapshot.items] : [];
      void cloud.deleteItem(tripId, dayId, item.id);
      showToast(`已刪除「${item.location}」`, () => {
        void cloud.restoreDayItems(tripId, dayId, previousItems);
        setToast(null);
      });
    } else {
      const daySnapshot = activeTrip?.days.find((d) => d.id === dayId);
      const previousItems = daySnapshot ? [...daySnapshot.items] : [];
      local.deleteItem(tripId, dayId, item.id);
      showToast(`已刪除「${item.location}」`, () => {
        local.reorderItems(tripId, dayId, previousItems);
        setToast(null);
      });
    }
  };

  const handleUploadLocalToCloud = async (sourceTrips: Trip[]) => {
    if (!user || sourceTrips.length === 0) return;
    setMigratingLocal(true);
    try {
      await cloud.importTrip(sourceTrips[0]);
      showToast(`已將「${sourceTrips[0].name}」儲存至 Firestore 雲端`);
    } finally {
      setMigratingLocal(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <TopBar
        user={user}
        authReady={authReady}
        isSigningIn={isSigningIn}
        hasActiveDay={Boolean(activeTrip && activeDay)}
        onSignIn={signInWithGoogle}
        onSignOut={signOutUser}
        onOpenTripManager={() => setIsTripManagerOpen(true)}
        onOpenAiSuggestions={() => setIsAiSuggestOpen(true)}
        onCopyPlainText={handleCopyPlainText}
        onExportJson={handleExportJson}
        onAddNewItem={() => setIsAddingItem(true)}
      />

      {/* Non-intrusive Guest Sync Prompt Bar */}
      {authReady && !user && (
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span>目前使用瀏覽器本機暫存，登入 Google 帳號即可把行程存入 Firestore 並與旅伴共同編輯。</span>
            </span>
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={isSigningIn}
              className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isSigningIn ? '登入中...' : '立即登入雲端'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      {isCloudMode && cloud.isLoading && !activeTrip ? (
        <div className="flex-1 w-full max-w-[1440px] mx-auto flex flex-col md:flex-row">
          <aside className="w-full md:w-[290px] lg:w-[320px] shrink-0 bg-slate-50/80 border-b md:border-b-0 md:border-r border-slate-200 p-5 space-y-4">
            <div className="h-6 w-40 bg-slate-200 rounded-md animate-pulse" />
            <div className="h-4 w-52 bg-slate-200 rounded-md animate-pulse" />
            <div className="pt-4 space-y-2">
              <div className="h-14 bg-slate-200 rounded-lg animate-pulse" />
              <div className="h-14 bg-slate-200 rounded-lg animate-pulse" />
              <div className="h-14 bg-slate-200 rounded-lg animate-pulse" />
            </div>
          </aside>
          <main className="flex-1 p-8 max-w-4xl space-y-4">
            <div className="h-8 w-64 bg-slate-200 rounded-md animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-xl animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-xl animate-pulse" />
          </main>
        </div>
      ) : isCloudMode && (!activeTrip || !activeDay) ? (
        <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-14 flex items-center justify-center">
          <div className="w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                歡迎使用雲端行程同步
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                您的 Firestore 雲端空間目前尚未有行程，可以選擇匯入本機行程、建立新旅程，或輸入旅伴分享的邀請碼加入共同編輯。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={migratingLocal}
                onClick={() => handleUploadLocalToCloud(local.trips.length ? local.trips : DEFAULT_TRIPS)}
                className="flex items-start gap-3 p-4 text-left bg-teal-700 hover:bg-teal-800 text-white rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                <UploadCloud className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold">
                    {migratingLocal ? '上傳同步中...' : `匯入「${(local.trips[0] || DEFAULT_TRIPS[0]).name}」到雲端`}
                  </div>
                  <div className="mt-0.5 text-xs text-teal-100">
                    保留目前本機規劃的行程並存入 Firestore
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsTripManagerOpen(true)}
                className="flex items-start gap-3 p-4 text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">建立全新空白旅程</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    自訂旅程名稱、出發日期與天數
                  </div>
                </div>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!emptyJoinCode.trim()) return;
                const res = await cloud.joinTripByInviteCode(emptyJoinCode);
                showToast(res.message);
                if (res.ok) setEmptyJoinCode('');
              }}
              className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 shrink-0">
                <UserPlus className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <span>有旅伴的邀請碼？</span>
              </div>
              <input
                type="text"
                value={emptyJoinCode}
                onChange={(e) => setEmptyJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="輸入 8 碼邀請碼"
                className="flex-1 min-w-[160px] max-w-[220px] px-3 py-1.5 text-sm font-mono uppercase tracking-wider bg-slate-50 border border-slate-300 rounded-lg placeholder:normal-case placeholder:tracking-normal focus:bg-white focus:outline-none focus:border-teal-600"
              />
              <button
                type="submit"
                disabled={emptyJoinCode.trim().length < 8}
                className="px-4 py-1.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                加入行程
              </button>
            </form>
          </div>
        </main>
      ) : (
        <div className="flex-1 w-full max-w-[1440px] mx-auto flex flex-col md:flex-row">
          <DaysSidebar
            trips={trips}
            activeTrip={activeTrip}
            activeDayId={activeDay.id}
            onSelectTrip={(id) => {
              selectTrip(id);
              setIsAddingItem(false);
            }}
            onSelectDay={(id) => {
              selectDay(id);
              setIsAddingItem(false);
            }}
            onUpdateTripMeta={updateTripMeta}
            onAddDay={(tripId) => {
              void addDay(tripId);
              setIsAddingItem(false);
            }}
            onDeleteDay={deleteDay}
            onReorderDays={reorderDays}
            onOpenTripManager={() => setIsTripManagerOpen(true)}
          />

          <DayItineraryPane
            trip={activeTrip}
            day={activeDay}
            dayIndex={activeDayIndex}
            isAddingItem={isAddingItem}
            onSetIsAddingItem={setIsAddingItem}
            onUpdateDayTitle={updateDayTitle}
            onAddItem={addItem}
            onUpdateItem={updateItem}
            onDeleteItem={handleDeleteItem}
            onReorderItems={reorderItems}
            onSortDayByTime={sortDayByTime}
            onOpenAiSuggestions={() => setIsAiSuggestOpen(true)}
          />
        </div>
      )}

      {activeTrip && (
        <AiSuggestionsModal
          isOpen={isAiSuggestOpen}
          trip={activeTrip}
          activeDayIndex={activeDayIndex}
          onClose={() => setIsAiSuggestOpen(false)}
          onAcceptRecommendation={(dayId, payload, dayNumber) => {
            void addItem(activeTrip.id, dayId, payload, true);
            showToast(`已將「${payload.location}」加入至 Day ${dayNumber}`);
          }}
          onJumpToDay={(dayId) => {
            selectDay(dayId);
            setIsAddingItem(false);
          }}
        />
      )}

      <TripManagerModal
        isOpen={isTripManagerOpen}
        user={user}
        isSigningIn={isSigningIn}
        trips={trips}
        activeTrip={activeTrip}
        onClose={() => setIsTripManagerOpen(false)}
        onSignIn={signInWithGoogle}
        onSignOut={signOutUser}
        onSelectTrip={(id) => {
          selectTrip(id);
          setIsAddingItem(false);
        }}
        onCreateTrip={(name, startDate, dayCount) => {
          void createTrip(name, startDate, dayCount);
        }}
        onDeleteTrip={(id) => {
          void deleteTrip(id);
        }}
        onImportTrip={(trip) => {
          void importTrip(trip);
        }}
        onResetSampleTrips={isCloudMode ? undefined : local.resetSampleTrips}
        onGenerateInvite={isCloudMode ? cloud.generateInviteCode : undefined}
        onRevokeInvite={isCloudMode ? cloud.revokeInviteCode : undefined}
        onJoinByInvite={isCloudMode ? cloud.joinTripByInviteCode : undefined}
        onNotify={(msg) => showToast(msg)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 bg-slate-900 text-white text-sm rounded-xl shadow-lg border border-slate-800"
        >
          <span>{toast.message}</span>
          {toast.undoAction && (
            <button
              type="button"
              onClick={toast.undoAction}
              className="text-teal-300 hover:text-teal-200 font-semibold cursor-pointer"
            >
              復原
            </button>
          )}
        </div>
      )}
    </div>
  );
}
