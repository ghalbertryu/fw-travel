import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Compass,
  MapPin,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import type { ItineraryItem, Trip } from '../types/itinerary';
import { formatDayDate } from '../utils/itineraryUtils';

interface DayOverview {
  dayNumber: number;
  daySummary: string;
  gapWindows: string[];
}

interface AiRecommendation {
  dayNumber: number;
  gapLabel: string;
  time: string;
  endTime: string;
  location: string;
  notes: string;
}

interface AiSuggestResponse {
  tripSummary: string;
  dayOverviews: DayOverview[];
  recommendations: AiRecommendation[];
}

interface AiSuggestionsModalProps {
  isOpen: boolean;
  trip: Trip;
  activeDayIndex: number;
  onClose: () => void;
  onAcceptRecommendation: (
    dayId: string,
    payload: Omit<ItineraryItem, 'id'>,
    dayNumber: number
  ) => void;
  onJumpToDay: (dayId: string) => void;
}

export function AiSuggestionsModal({
  isOpen,
  trip,
  activeDayIndex,
  onClose,
  onAcceptRecommendation,
  onJumpToDay,
}: AiSuggestionsModalProps) {
  const [focusScope, setFocusScope] = useState<'all' | 'active'>('all');
  const [preference, setPreference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiSuggestResponse | null>(null);
  const [filterDay, setFilterDay] = useState<number | 'all'>('all');
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});
  const [lastTripId, setLastTripId] = useState<string>(trip.id);

  // Reset stale AI result when switching trips
  useEffect(() => {
    if (trip.id !== lastTripId) {
      setResult(null);
      setError(null);
      setAddedKeys({});
      setFilterDay('all');
      setLastTripId(trip.id);
    }
  }, [trip.id, lastTripId]);

  if (!isOpen) return null;

  const runAnalysis = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setAddedKeys({});
    setFilterDay('all');

    try {
      const response = await fetch('/api/itinerary/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripName: trip.name,
          startDate: trip.startDate,
          days: trip.days.map((d) => ({
            title: d.title,
            items: d.items.map((item) => ({
              time: item.time,
              endTime: item.endTime || '',
              location: item.location,
              notes: item.notes,
            })),
          })),
          focusDayNumber: focusScope === 'active' ? activeDayIndex + 1 : null,
          preference: preference.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || '無法取得 AI 行程建議，請稍後再試。');
        return;
      }

      setResult(data as AiSuggestResponse);
    } catch {
      setError('連線伺服器失敗，請確認網路狀態後再試。');
    } finally {
      setLoading(false);
    }
  };

  const filteredRecommendations = (result?.recommendations ?? []).filter((rec) =>
    filterDay === 'all' ? true : rec.dayNumber === filterDay
  );

  const handleAddRec = (rec: AiRecommendation, idx: number) => {
    const targetDay = trip.days[rec.dayNumber - 1];
    if (!targetDay) return;
    const key = `${rec.dayNumber}-${rec.time}-${rec.location}-${idx}`;
    onAcceptRecommendation(
      targetDay.id,
      {
        time: /^\d{2}:\d{2}$/.test(rec.time) ? rec.time : '14:00',
        endTime: /^\d{2}:\d{2}$/.test(rec.endTime) ? rec.endTime : undefined,
        location: rec.location,
        notes: rec.notes,
      },
      rec.dayNumber
    );
    setAddedKeys((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-suggest-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="ai-suggest-title" className="text-lg font-bold text-slate-900">
              行程整理與空檔景點推薦
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              分析「{trip.name}」全部 {trip.days.length} 天路線動線，針對空檔時段推薦順路景點
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Controls Form */}
          <form
            onSubmit={runAnalysis}
            className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setFocusScope('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    focusScope === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  分析全趟 {trip.days.length} 天
                </button>
                <button
                  type="button"
                  onClick={() => setFocusScope('active')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    focusScope === 'active'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  優先加強 Day {activeDayIndex + 1}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>分析行程中...</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>{result ? '重新整理與推薦' : '整理行程並推薦空檔'}</span>
                  </>
                )}
              </button>
            </div>

            <div>
              <label
                htmlFor="ai-preference-input"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                推薦偏好（選填）
              </label>
              <input
                id="ai-preference-input"
                type="text"
                value={preference}
                onChange={(e) => setPreference(e.target.value)}
                maxLength={200}
                placeholder="例如：想找特色咖啡廳休息、順路晚餐、室內雨天備案、適合長輩或親子..."
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
              />
            </div>
          </form>

          {/* Error State */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
              <p className="text-sm text-red-800">{error}</p>
              <button
                type="button"
                onClick={() => void runAnalysis()}
                className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-100 rounded-lg shrink-0 cursor-pointer"
              >
                重試
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="space-y-4">
              <div className="p-5 border border-slate-200 rounded-xl space-y-2.5">
                <div className="h-4 w-36 bg-slate-200 rounded animate-pulse" />
                <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                <div className="h-4 w-4/5 bg-slate-100 rounded animate-pulse" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="h-28 bg-slate-100 rounded-xl animate-pulse" />
                <div className="h-28 bg-slate-100 rounded-xl animate-pulse" />
              </div>
            </div>
          )}

          {/* Initial Empty State */}
          {!loading && !error && !result && (
            <div className="py-10 px-6 text-center border border-dashed border-slate-200 rounded-xl">
              <p className="text-base font-semibold text-slate-800">
                一鍵整理所有天數，找出可利用的空檔時間
              </p>
              <p className="mt-1.5 text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
                點擊上方「整理行程並推薦空檔」，系統會讀取整趟旅行第 1 天到第 {trip.days.length} 天的時間與地點，彙整每日節奏並針對空檔推薦順路景點，讓您直接一鍵加入行程。
              </p>
            </div>
          )}

          {/* Results */}
          {!loading && result && (
            <div className="space-y-7">
              {/* Overall Trip Summary + Per-Day Overview */}
              <section aria-labelledby="trip-summary-heading" className="space-y-4">
                <h3 id="trip-summary-heading" className="text-sm font-bold text-slate-900">
                  全趟行程總整理
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4">
                  {result.tripSummary}
                </p>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {result.dayOverviews.map((overview) => {
                    const dayObj = trip.days[overview.dayNumber - 1];
                    const dateLabel = formatDayDate(trip.startDate, overview.dayNumber - 1);
                    return (
                      <div key={overview.dayNumber} className="p-4 bg-white space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-2 text-xs tabular-nums">
                            <span className="font-mono font-semibold text-teal-700">
                              Day {overview.dayNumber}
                            </span>
                            {dateLabel && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="text-slate-500">{dateLabel}</span>
                              </>
                            )}
                            {dayObj?.title && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-medium text-slate-800">{dayObj.title}</span>
                              </>
                            )}
                          </div>
                          {dayObj && (
                            <button
                              type="button"
                              onClick={() => {
                                onJumpToDay(dayObj.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline cursor-pointer shrink-0"
                            >
                              <span>前往當天</span>
                              <ArrowRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-slate-600 leading-relaxed">
                          {overview.daySummary}
                        </p>

                        {overview.gapWindows.length > 0 && (
                          <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            <span className="font-medium text-slate-700">空檔時段：</span>
                            <span>{overview.gapWindows.join(' · ')}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Recommendations for Gaps */}
              <section aria-labelledby="gap-recs-heading" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 id="gap-recs-heading" className="text-sm font-bold text-slate-900">
                    針對空檔推薦的景點（{filteredRecommendations.length}）
                  </h3>

                  {result.dayOverviews.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setFilterDay('all')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          filterDay === 'all'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        全部天數
                      </button>
                      {result.dayOverviews.map((d) => (
                        <button
                          key={d.dayNumber}
                          type="button"
                          onClick={() => setFilterDay(d.dayNumber)}
                          className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            filterDay === d.dayNumber
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Day {d.dayNumber}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {filteredRecommendations.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center border border-slate-200 rounded-xl">
                    此篩選天數暫無額外推薦項目。
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredRecommendations.map((rec, idx) => {
                      const targetDay = trip.days[rec.dayNumber - 1];
                      const key = `${rec.dayNumber}-${rec.time}-${rec.location}-${idx}`;
                      const isAdded = Boolean(addedKeys[key]);

                      return (
                        <div
                          key={key}
                          className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                        >
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                              <span className="font-mono font-semibold text-teal-700">
                                Day {rec.dayNumber}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="font-mono font-medium text-slate-800">
                                {rec.time}
                                {rec.endTime ? ` – ${rec.endTime}` : ''}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-slate-500">{rec.gapLabel}</span>
                            </div>

                            <div className="flex items-start gap-1.5">
                              <MapPin
                                className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <h4 className="text-base font-semibold text-slate-900 leading-snug">
                                {rec.location}
                              </h4>
                            </div>

                            <p className="pl-5.5 text-sm text-slate-600 leading-relaxed">
                              {rec.notes}
                            </p>
                          </div>

                          {targetDay && (
                            <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-end gap-2">
                              {isAdded ? (
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg whitespace-nowrap">
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  已加入 Day {rec.dayNumber}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleAddRec(rec, idx)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>加入至 Day {rec.dayNumber}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
