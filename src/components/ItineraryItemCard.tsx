import { ChevronDown, ChevronUp, GripVertical, MapPin, Pencil, Trash2 } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import type { ItineraryItem, TripDay } from '../types/itinerary';
import { formatTimeDisplay } from '../utils/itineraryUtils';
import { ItineraryItemForm } from './ItineraryItemForm';

interface ItineraryItemCardProps {
  item: ItineraryItem;
  index: number;
  totalCount: number;
  isEditing: boolean;
  isDraggable: boolean;
  days: TripDay[];
  currentDayId: string;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (
    values: { time: string; endTime?: string; location: string; notes: string },
    targetDayId?: string
  ) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export function ItineraryItemCard({
  item,
  index,
  totalCount,
  isEditing,
  isDraggable,
  days,
  currentDayId,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: ItineraryItemCardProps) {
  const dragControls = useDragControls();

  const cardInner = isEditing ? (
    <ItineraryItemForm
      mode="edit"
      initialValues={item}
      days={days}
      currentDayId={currentDayId}
      onSubmit={onSaveEdit}
      onCancel={onCancelEdit}
    />
  ) : (
    <div className="group flex items-stretch bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors">
      {/* Drag Handle */}
      {isDraggable ? (
        <button
          type="button"
          onPointerDown={(e) => dragControls.start(e)}
          aria-label={`拖拉排序：${item.location}`}
          title="按住上下拖拉調整順序"
          className="px-3 flex items-center justify-center text-slate-300 hover:text-slate-600 touch-none cursor-grab active:cursor-grabbing border-r border-slate-100 rounded-l-xl transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : (
        <div className="px-3 flex items-center justify-center text-slate-200 border-r border-slate-100 rounded-l-xl shrink-0">
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-5">
        {/* Time & Sequence */}
        <div className="sm:w-32 shrink-0 flex sm:flex-col items-baseline sm:items-start justify-between gap-2">
          <div className="font-mono tabular-nums text-sm font-semibold text-teal-800">
            {formatTimeDisplay(item)}
          </div>
          <div className="font-mono tabular-nums text-xs text-slate-400">
            #{String(index + 1).padStart(2, '0')}
          </div>
        </div>

        {/* Location & Notes */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-1.5">
            <MapPin
              className="w-4 h-4 text-slate-400 shrink-0 mt-1"
              aria-hidden="true"
            />
            <h3 className="text-base font-semibold text-slate-900 leading-snug break-words">
              {item.location}
            </h3>
          </div>

          {item.notes ? (
            <p className="mt-1.5 pl-5.5 text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words">
              {item.notes}
            </p>
          ) : (
            <p className="mt-1 pl-5.5 text-xs text-slate-400">無備註</p>
          )}
        </div>

        {/* Row Actions */}
        <div className="flex items-center justify-end gap-1 shrink-0 pt-1 sm:pt-0">
          {isDraggable && (
            <div className="flex items-center gap-0.5 mr-1">
              <button
                type="button"
                onClick={onMoveUp}
                disabled={index === 0}
                aria-label="向上移動一格"
                title="上移"
                className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-25 disabled:pointer-events-none rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onMoveDown}
                disabled={index === totalCount - 1}
                aria-label="向下移動一格"
                title="下移"
                className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-25 disabled:pointer-events-none rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onStartEdit}
            aria-label={`編輯 ${item.location}`}
            title="編輯項目"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>編輯</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label={`刪除 ${item.location}`}
            title="刪除項目"
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  if (!isDraggable) {
    return <div>{cardInner}</div>;
  }

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={dragControls}
      whileDrag={{
        scale: 1.01,
        boxShadow: '0 12px 28px -6px rgba(15, 23, 42, 0.14)',
        zIndex: 20,
      }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="relative"
    >
      {cardInner}
    </Reorder.Item>
  );
}
