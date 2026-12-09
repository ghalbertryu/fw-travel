import React, { useState } from 'react';
import { Calendar, Check, GripVertical, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import type { Trip, TripDay } from '../types/itinerary';
import { formatDayDate, formatTripDateRange } from '../utils/itineraryUtils';

interface DayRowProps {
  day: TripDay;
  index: number;
  startDate: string;
  isActive: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

function DayRow({
  day,
  index,
  startDate,
  isActive,
  canDelete,
  onSelect,
  onDelete,
}: DayRowProps) {
  const dragControls = useDragControls();
  const dateLabel = formatDayDate(startDate, index);

  return (
    <Reorder.Item
      value={day}
      dragListener={false}
      dragControls={dragControls}
      className={`group relative flex items-center gap-2 rounded-lg border transition-colors ${
        isActive
          ? 'bg-slate-900 border-slate-900 text-white'
          : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300 hover:bg-slate-50/70'
      }`}
    >
      <button
        type="button"
        onPointerDown={(e) => dragControls.start(e)}
        aria-label={`拖拉調整第 ${index + 1} 天順序`}
        title="拖拉調整天數順序"
        className={`pl-2.5 py-3 touch-none cursor-grab active:cursor-grabbing shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 rounded-l-lg ${
          isActive
            ? 'text-slate-400 hover:text-white'
            : 'text-slate-300 group-hover:text-slate-500'
        }`}
      >
        <GripVertical className="w-4 h-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 py-2.5 pr-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600 rounded-md"
      >
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span
              className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                isActive ? 'text-teal-300' : 'text-teal-700'
              }`}
            >
              Day {index + 1}
            </span>
            {dateLabel && (
              <span
                className={`text-xs truncate tabular-nums ${
                  isActive ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {dateLabel}
              </span>
            )}
          </div>
          <span
            className={`text-xs tabular-nums shrink-0 ${
              isActive ? 'text-slate-300' : 'text-slate-400'
            }`}
          >
            {day.items.length} 項
          </span>
        </div>

        <div
          className={`mt-0.5 text-sm font-medium truncate ${
            isActive
              ? day.title
                ? 'text-white'
                : 'text-slate-400'
              : day.title
              ? 'text-slate-800'
              : 'text-slate-400'
          }`}
        >
          {day.title.trim() || '未設定當日主題'}
        </div>
      </button>

      {canDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label={`刪除第 ${index + 1} 天`}
          title="刪除此天"
          className={`mr-2 p-1.5 rounded-md transition-opacity cursor-pointer shrink-0 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-teal-600 ${
            isActive
              ? 'text-slate-400 hover:text-red-300 hover:bg-slate-800 opacity-70 hover:opacity-100'
              : 'text-slate-400 hover:text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </Reorder.Item>
  );
}

interface DaysSidebarProps {
  trips: Trip[];
  activeTrip: Trip;
  activeDayId: string;
  onSelectTrip: (tripId: string) => void;
  onSelectDay: (dayId: string) => void;
  onUpdateTripMeta: (tripId: string, updates: { name?: string; startDate?: string }) => void;
  onAddDay: (tripId: string) => void;
  onDeleteDay: (tripId: string, dayId: string) => void;
  onReorderDays: (tripId: string, newDays: TripDay[]) => void;
  onOpenTripManager: () => void;
}

export function DaysSidebar({
  trips,
  activeTrip,
  activeDayId,
  onSelectTrip,
  onSelectDay,
  onUpdateTripMeta,
  onAddDay,
  onDeleteDay,
  onReorderDays,
  onOpenTripManager,
}: DaysSidebarProps) {
  const [isEditingTrip, setIsEditingTrip] = useState(false);
  const [draftName, setDraftName] = useState(activeTrip.name);
  const [draftStartDate, setDraftStartDate] = useState(activeTrip.startDate);

  const totalItems = activeTrip.days.reduce((sum, d) => sum + d.items.length, 0);

  const startEditingTrip = () => {
    setDraftName(activeTrip.name);
    setDraftStartDate(activeTrip.startDate);
    setIsEditingTrip(true);
  };

  const saveTripMeta = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateTripMeta(activeTrip.id, {
      name: draftName.trim() || activeTrip.name,
      startDate: draftStartDate,
    });
    setIsEditingTrip(false);
  };

  return (
    <aside
      aria-label="旅程與天數導覽"
      className="w-full md:w-[290px] lg:w-[320px] shrink-0 bg-slate-50/80 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col"
    >
      {/* Trip Selector & Metadata Header */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-white">
        {trips.length > 1 && (
          <div className="mb-3 flex items-center justify-between gap-2">
            <label htmlFor="trip-switcher" className="text-xs font-medium text-slate-500">
              切換旅程
            </label>
            <select
              id="trip-switcher"
              value={activeTrip.id}
              onChange={(e) => onSelectTrip(e.target.value)}
              className="flex-1 min-w-0 max-w-[190px] text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-teal-600 cursor-pointer"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {isEditingTrip ? (
          <form onSubmit={saveTripMeta} className="space-y-2.5">
            <div>
              <label htmlFor="trip-name-input" className="block text-xs font-medium text-slate-600 mb-1">
                旅程名稱
              </label>
              <input
                id="trip-name-input"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                autoFocus
                required
              />
            </div>
            <div>
              <label htmlFor="trip-date-input" className="block text-xs font-medium text-slate-600 mb-1">
                出發日期（自動計算每日星期）
              </label>
              <input
                id="trip-date-input"
                type="date"
                value={draftStartDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditingTrip(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                儲存
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-lg font-bold text-slate-900 leading-snug break-words">
                {activeTrip.name}
              </h1>
              <button
                type="button"
                onClick={startEditingTrip}
                aria-label="編輯旅程名稱與出發日期"
                title="編輯旅程資訊"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                {formatTripDateRange(activeTrip)}
              </span>
              <span aria-hidden="true">·</span>
              <span>共 {activeTrip.days.length} 天</span>
              <span aria-hidden="true">·</span>
              <span>{totalItems} 個行程</span>
              {activeTrip.memberIds && activeTrip.memberIds.length > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeTrip.memberIds.length} 人協作</span>
                </>
              )}
            </div>

            <div className="mt-3 md:hidden flex items-center gap-4 text-xs font-medium text-teal-700">
              <button
                type="button"
                onClick={onOpenTripManager}
                className="hover:underline underline-offset-4 cursor-pointer"
              >
                管理與分享旅程
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Days List */}
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-3 px-0.5">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500">
            行程天數
          </h2>
          <span className="text-xs text-slate-400">可拖拉排序</span>
        </div>

        <Reorder.Group
          axis="y"
          values={activeTrip.days}
          onReorder={(newDays) => onReorderDays(activeTrip.id, newDays)}
          className="space-y-2"
        >
          {activeTrip.days.map((day, idx) => (
            <DayRow
              key={day.id}
              day={day}
              index={idx}
              startDate={activeTrip.startDate}
              isActive={day.id === activeDayId}
              canDelete={activeTrip.days.length > 1}
              onSelect={() => onSelectDay(day.id)}
              onDelete={() => onDeleteDay(activeTrip.id, day.id)}
            />
          ))}
        </Reorder.Group>

        <button
          type="button"
          onClick={() => onAddDay(activeTrip.id)}
          className="mt-3 w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-dashed border-slate-300 hover:border-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          <Plus className="w-4 h-4 text-teal-700" aria-hidden="true" />
          <span>新增一天</span>
        </button>
      </div>
    </aside>
  );
}
