import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { ItineraryItem, TripDay } from '../types/itinerary';

interface ItineraryItemFormProps {
  mode: 'create' | 'edit';
  initialValues?: Partial<ItineraryItem>;
  days?: TripDay[];
  currentDayId?: string;
  onSubmit: (
    values: {
      time: string;
      endTime?: string;
      location: string;
      notes: string;
    },
    targetDayId?: string
  ) => void;
  onCancel: () => void;
}

export function ItineraryItemForm({
  mode,
  initialValues,
  days,
  currentDayId,
  onSubmit,
  onCancel,
}: ItineraryItemFormProps) {
  const [time, setTime] = useState(initialValues?.time ?? '09:00');
  const [endTime, setEndTime] = useState(initialValues?.endTime ?? '');
  const [location, setLocation] = useState(initialValues?.location ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [targetDayId, setTargetDayId] = useState(currentDayId ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      setError('請輸入行程地點名稱');
      return;
    }
    setError('');
    onSubmit(
      {
        time: time || '09:00',
        endTime: endTime.trim() ? endTime.trim() : undefined,
        location: location.trim(),
        notes: notes.trim(),
      },
      mode === 'edit' && targetDayId ? targetDayId : undefined
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onCancel();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      className="bg-slate-50/90 border border-teal-600/40 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">
          {mode === 'create' ? '新增行程項目' : '編輯行程項目'}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="關閉表單"
          className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
        <div className="sm:col-span-3">
          <label
            htmlFor={`item-time-${mode}`}
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            開始時間
          </label>
          <input
            id={`item-time-${mode}`}
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
            className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`item-endtime-${mode}`}
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            結束時間（選填）
          </label>
          <input
            id={`item-endtime-${mode}`}
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="sm:col-span-6">
          <label
            htmlFor={`item-location-${mode}`}
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            地點名稱
          </label>
          <input
            id={`item-location-${mode}`}
            type="text"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              if (error) setError('');
            }}
            placeholder="例如：淺草寺雷門、明治神宮、築地市場"
            autoFocus
            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
          />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
      </div>

      <div>
        <label
          htmlFor={`item-notes-${mode}`}
          className="block text-xs font-medium text-slate-700 mb-1"
        >
          備註（交通方式、預約編號、必吃清單等）
        </label>
        <textarea
          id={`item-notes-${mode}`}
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="輸入備註細節，支援多行文字..."
          className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-teal-600 resize-y"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {mode === 'edit' && days && days.length > 1 ? (
          <div className="flex items-center gap-2">
            <label htmlFor="move-to-day" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              移動至：
            </label>
            <select
              id="move-to-day"
              value={targetDayId}
              onChange={(e) => setTargetDayId(e.target.value)}
              className="text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-teal-600 cursor-pointer"
            >
              {days.map((d, idx) => (
                <option key={d.id} value={d.id}>
                  Day {idx + 1} {d.title ? `· ${d.title}` : ''}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            取消
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{mode === 'create' ? '加入行程' : '儲存變更'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
