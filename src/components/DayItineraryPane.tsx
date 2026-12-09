import React, { useEffect, useState } from 'react';
import { ArrowUpDown, Check, Compass, Pencil, Plus, Search, X } from 'lucide-react';
import { Reorder } from 'motion/react';
import type { ItineraryItem, Trip, TripDay } from '../types/itinerary';
import { formatDayDate, getDayTimeSpan } from '../utils/itineraryUtils';
import { ItineraryItemCard } from './ItineraryItemCard';
import { ItineraryItemForm } from './ItineraryItemForm';

interface DayItineraryPaneProps {
  trip: Trip;
  day: TripDay;
  dayIndex: number;
  isAddingItem: boolean;
  onSetIsAddingItem: (open: boolean) => void;
  onUpdateDayTitle: (tripId: string, dayId: string, title: string) => void;
  onAddItem: (
    tripId: string,
    dayId: string,
    payload: Omit<ItineraryItem, 'id'>
  ) => void;
  onUpdateItem: (
    tripId: string,
    dayId: string,
    itemId: string,
    updates: Omit<ItineraryItem, 'id'>,
    targetDayId?: string
  ) => void;
  onDeleteItem: (tripId: string, dayId: string, item: ItineraryItem) => void;
  onReorderItems: (tripId: string, dayId: string, newItems: ItineraryItem[]) => void;
  onSortDayByTime: (tripId: string, dayId: string) => void;
  onOpenAiSuggestions: () => void;
}

export function DayItineraryPane({
  trip,
  day,
  dayIndex,
  isAddingItem,
  onSetIsAddingItem,
  onUpdateDayTitle,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onReorderItems,
  onSortDayByTime,
  onOpenAiSuggestions,
}: DayItineraryPaneProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(day.title);
  const [searchQuery, setSearchQuery] = useState('');

  // Sync draftTitle & reset transient edit state when switching days
  useEffect(() => {
    setDraftTitle(day.title);
    setIsEditingTitle(false);
    setEditingItemId(null);
    setSearchQuery('');
  }, [day.id, day.title]);

  const dateLabel = formatDayDate(trip.startDate, dayIndex);
  const timeSpan = getDayTimeSpan(day);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearchActive = normalizedQuery.length > 0;
  const visibleItems = isSearchActive
    ? day.items.filter(
        (item) =>
          item.location.toLowerCase().includes(normalizedQuery) ||
          item.notes.toLowerCase().includes(normalizedQuery) ||
          item.time.toLowerCase().includes(normalizedQuery)
      )
    : day.items;

  const saveDayTitle = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDayTitle(trip.id, day.id, draftTitle.trim());
    setIsEditingTitle(false);
  };

  const handleMoveItem = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= day.items.length) return;
    const next = [...day.items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onReorderItems(trip.id, day.id, next);
  };

  return (
    <main className="flex-1 min-w-0 bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {/* Day Header */}
        <div className="pb-6 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span className="font-mono font-semibold text-teal-700">
              Day {dayIndex + 1}
            </span>
            {dateLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{dateLabel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>共 {day.items.length} 個行程</span>
            {timeSpan && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{timeSpan}</span>
              </>
            )}
          </div>

          {/* Editable Day Title */}
          <div className="mt-2">
            {isEditingTitle ? (
              <form onSubmit={saveDayTitle} className="flex items-center gap-2 max-w-xl">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="輸入當天行程主題，例如：淺草寺與晴空塔散步"
                  autoFocus
                  className="flex-1 min-w-0 px-3 py-1.5 text-lg font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                />
                <button
                  type="submit"
                  aria-label="儲存當日主題"
                  className="p-2 text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftTitle(day.title);
                    setIsEditingTitle(false);
                  }}
                  aria-label="取消編輯主題"
                  className="p-2 text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h2
                  onClick={() => setIsEditingTitle(true)}
                  className={`text-2xl sm:text-3xl font-bold tracking-tight cursor-pointer hover:text-teal-800 transition-colors text-balance ${
                    day.title.trim() ? 'text-slate-900' : 'text-slate-400'
                  }`}
                  title="點擊編輯當日主題"
                >
                  {day.title.trim() || `第 ${dayIndex + 1} 天行程`}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  aria-label="編輯當日主題"
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Day Toolbar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋當天時間、地點或備註..."
                className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600 transition-colors"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAiSuggestions}
                title="整理全趟行程並針對空檔推薦景點"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <Compass className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>AI 建議</span>
              </button>

              {day.items.length > 1 && (
                <button
                  type="button"
                  onClick={() => onSortDayByTime(trip.id, day.id)}
                  title="依開始時間由早到晚自動排列"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>依時間排序</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingItemId(null);
                  onSetIsAddingItem(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>新增項目</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inline Create Item Form */}
        {isAddingItem && (
          <div className="mt-6">
            <ItineraryItemForm
              mode="create"
              onSubmit={(values) => {
                onAddItem(trip.id, day.id, values);
                onSetIsAddingItem(false);
              }}
              onCancel={() => onSetIsAddingItem(false)}
            />
          </div>
        )}

        {/* Search Active Notice */}
        {isSearchActive && (
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
            <span>
              顯示「{searchQuery}」的篩選結果（{visibleItems.length} / {day.items.length} 項）。清除搜尋後即可拖拉排序。
            </span>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-teal-700 font-medium hover:underline cursor-pointer ml-3 shrink-0"
            >
              清除搜尋
            </button>
          </div>
        )}

        {/* Itinerary Items List */}
        <div className="mt-6">
          {day.items.length === 0 ? (
            <div className="py-16 px-6 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
              <p className="text-base font-semibold text-slate-800">
                這一天還沒有安排行程
              </p>
              <p className="mt-1 text-sm text-slate-500">
                加入第一個時間、地點與備註，開始規劃 Day {dayIndex + 1} 的路線。
              </p>
              {!isAddingItem && (
                <button
                  type="button"
                  onClick={() => onSetIsAddingItem(true)}
                  className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>新增第一個行程</span>
                </button>
              )}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="py-12 px-6 text-center border border-slate-200 rounded-xl">
              <p className="text-sm font-medium text-slate-700">
                找不到符合「{searchQuery}」的行程項目
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-3 text-sm font-medium text-teal-700 hover:underline cursor-pointer"
              >
                顯示當天全部 {day.items.length} 個行程
              </button>
            </div>
          ) : isSearchActive ? (
            <div className="space-y-3">
              {visibleItems.map((item, idx) => (
                <ItineraryItemCard
                  key={item.id}
                  item={item}
                  index={idx}
                  totalCount={visibleItems.length}
                  isEditing={editingItemId === item.id}
                  isDraggable={false}
                  days={trip.days}
                  currentDayId={day.id}
                  onStartEdit={() => {
                    onSetIsAddingItem(false);
                    setEditingItemId(item.id);
                  }}
                  onCancelEdit={() => setEditingItemId(null)}
                  onSaveEdit={(values, targetDayId) => {
                    onUpdateItem(trip.id, day.id, item.id, values, targetDayId);
                    setEditingItemId(null);
                  }}
                  onDelete={() => onDeleteItem(trip.id, day.id, item)}
                  onMoveUp={() => {}}
                  onMoveDown={() => {}}
                />
              ))}
            </div>
          ) : (
            <Reorder.Group
              axis="y"
              values={day.items}
              onReorder={(newItems) => onReorderItems(trip.id, day.id, newItems)}
              className="space-y-3"
            >
              {day.items.map((item, idx) => (
                <ItineraryItemCard
                  key={item.id}
                  item={item}
                  index={idx}
                  totalCount={day.items.length}
                  isEditing={editingItemId === item.id}
                  isDraggable={editingItemId === null}
                  days={trip.days}
                  currentDayId={day.id}
                  onStartEdit={() => {
                    onSetIsAddingItem(false);
                    setEditingItemId(item.id);
                  }}
                  onCancelEdit={() => setEditingItemId(null)}
                  onSaveEdit={(values, targetDayId) => {
                    onUpdateItem(trip.id, day.id, item.id, values, targetDayId);
                    setEditingItemId(null);
                  }}
                  onDelete={() => onDeleteItem(trip.id, day.id, item)}
                  onMoveUp={() => handleMoveItem(idx, idx - 1)}
                  onMoveDown={() => handleMoveItem(idx, idx + 1)}
                />
              ))}
            </Reorder.Group>
          )}
        </div>

        {/* Quick bottom add trigger when list is long */}
        {day.items.length > 0 && !isAddingItem && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => {
                setEditingItemId(null);
                onSetIsAddingItem(true);
              }}
              className="w-full py-3 px-4 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 bg-slate-50/70 hover:bg-slate-100 border border-dashed border-slate-200 hover:border-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>新增項目到 Day {dayIndex + 1}</span>
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
