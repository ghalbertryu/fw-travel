import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TRIPS } from '../data/defaultTrips';
import type { ItineraryItem, Trip, TripDay } from '../types/itinerary';
import { createId, sortItemsByTime } from '../utils/itineraryUtils';

const STORAGE_KEY = 'itinera_trips_v1';
const ACTIVE_TRIP_KEY = 'itinera_active_trip_v1';

function loadInitialTrips(): Trip[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TRIPS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return DEFAULT_TRIPS;
  } catch {
    return DEFAULT_TRIPS;
  }
}

function loadInitialActiveTripId(trips: Trip[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_TRIP_KEY);
    if (saved && trips.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return trips[0]?.id ?? '';
}

export function useTripsStorage() {
  const [trips, setTrips] = useState<Trip[]>(() => loadInitialTrips());
  const [activeTripId, setActiveTripId] = useState<string>(() =>
    loadInitialActiveTripId(loadInitialTrips())
  );
  const [activeDayId, setActiveDayId] = useState<string>(() => {
    const initialTrips = loadInitialTrips();
    const initialTripId = loadInitialActiveTripId(initialTrips);
    const trip = initialTrips.find((t) => t.id === initialTripId) ?? initialTrips[0];
    return trip?.days[0]?.id ?? '';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
    } catch {
      // ignore storage quota errors
    }
  }, [trips]);

  useEffect(() => {
    try {
      if (activeTripId) {
        localStorage.setItem(ACTIVE_TRIP_KEY, activeTripId);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeTripId]);

  const activeTrip = trips.find((t) => t.id === activeTripId) ?? trips[0];
  const activeDay =
    activeTrip?.days.find((d) => d.id === activeDayId) ?? activeTrip?.days[0];

  const selectTrip = useCallback(
    (tripId: string) => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      setActiveTripId(target.id);
      setActiveDayId(target.days[0]?.id ?? '');
    },
    [trips]
  );

  const selectDay = useCallback((dayId: string) => {
    setActiveDayId(dayId);
  }, []);

  const createTrip = useCallback((name: string, startDate: string, dayCount: number) => {
    const safeCount = Math.max(1, Math.min(30, dayCount));
    const days: TripDay[] = Array.from({ length: safeCount }, () => ({
      id: createId('day'),
      title: '',
      items: [],
    }));
    const newTrip: Trip = {
      id: createId('trip'),
      name: name.trim() || '未命名旅程',
      startDate,
      days,
      updatedAt: Date.now(),
    };
    setTrips((prev) => [newTrip, ...prev]);
    setActiveTripId(newTrip.id);
    setActiveDayId(newTrip.days[0].id);
    return newTrip;
  }, []);

  const updateTripMeta = useCallback(
    (tripId: string, updates: { name?: string; startDate?: string }) => {
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                name: updates.name !== undefined ? updates.name : trip.name,
                startDate: updates.startDate !== undefined ? updates.startDate : trip.startDate,
                updatedAt: Date.now(),
              }
            : trip
        )
      );
    },
    []
  );

  const deleteTrip = useCallback(
    (tripId: string) => {
      setTrips((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((t) => t.id !== tripId);
        if (activeTripId === tripId && remaining[0]) {
          setActiveTripId(remaining[0].id);
          setActiveDayId(remaining[0].days[0]?.id ?? '');
        }
        return remaining;
      });
    },
    [activeTripId]
  );

  const addDay = useCallback(
    (tripId: string) => {
      const newDay: TripDay = {
        id: createId('day'),
        title: '',
        items: [],
      };
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId
            ? { ...trip, days: [...trip.days, newDay], updatedAt: Date.now() }
            : trip
        )
      );
      setActiveDayId(newDay.id);
    },
    []
  );

  const updateDayTitle = useCallback((tripId: string, dayId: string, title: string) => {
    setTrips((prev) =>
      prev.map((trip) =>
        trip.id === tripId
          ? {
              ...trip,
              days: trip.days.map((d) => (d.id === dayId ? { ...d, title } : d)),
              updatedAt: Date.now(),
            }
          : trip
      )
    );
  }, []);

  const deleteDay = useCallback(
    (tripId: string, dayId: string) => {
      setTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== tripId || trip.days.length <= 1) return trip;
          const idx = trip.days.findIndex((d) => d.id === dayId);
          const nextDays = trip.days.filter((d) => d.id !== dayId);
          if (activeDayId === dayId && nextDays.length > 0) {
            const fallback = nextDays[Math.min(idx, nextDays.length - 1)];
            setActiveDayId(fallback.id);
          }
          return { ...trip, days: nextDays, updatedAt: Date.now() };
        })
      );
    },
    [activeDayId]
  );

  const reorderDays = useCallback((tripId: string, newDays: TripDay[]) => {
    setTrips((prev) =>
      prev.map((trip) =>
        trip.id === tripId ? { ...trip, days: newDays, updatedAt: Date.now() } : trip
      )
    );
  }, []);

  const addItem = useCallback(
    (
      tripId: string,
      dayId: string,
      payload: Omit<ItineraryItem, 'id'>,
      insertChronologically = false
    ) => {
      const newItem: ItineraryItem = {
        id: createId('item'),
        time: payload.time,
        endTime: payload.endTime,
        location: payload.location.trim(),
        notes: payload.notes.trim(),
      };
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                days: trip.days.map((d) => {
                  if (d.id !== dayId) return d;
                  const nextItems = [...d.items, newItem];
                  return {
                    ...d,
                    items: insertChronologically ? sortItemsByTime(nextItems) : nextItems,
                  };
                }),
                updatedAt: Date.now(),
              }
            : trip
        )
      );
    },
    []
  );

  const updateItem = useCallback(
    (
      tripId: string,
      dayId: string,
      itemId: string,
      updates: Omit<ItineraryItem, 'id'>,
      targetDayId?: string
    ) => {
      setTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== tripId) return trip;

          if (targetDayId && targetDayId !== dayId) {
            const updatedItem: ItineraryItem = {
              id: itemId,
              time: updates.time,
              endTime: updates.endTime,
              location: updates.location.trim(),
              notes: updates.notes.trim(),
            };
            return {
              ...trip,
              days: trip.days.map((d) => {
                if (d.id === dayId) {
                  return { ...d, items: d.items.filter((i) => i.id !== itemId) };
                }
                if (d.id === targetDayId) {
                  return { ...d, items: [...d.items, updatedItem] };
                }
                return d;
              }),
              updatedAt: Date.now(),
            };
          }

          return {
            ...trip,
            days: trip.days.map((d) =>
              d.id === dayId
                ? {
                    ...d,
                    items: d.items.map((item) =>
                      item.id === itemId
                        ? {
                            ...item,
                            time: updates.time,
                            endTime: updates.endTime,
                            location: updates.location.trim(),
                            notes: updates.notes.trim(),
                          }
                        : item
                    ),
                  }
                : d
            ),
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const deleteItem = useCallback((tripId: string, dayId: string, itemId: string) => {
    setTrips((prev) =>
      prev.map((trip) =>
        trip.id === tripId
          ? {
              ...trip,
              days: trip.days.map((d) =>
                d.id === dayId
                  ? { ...d, items: d.items.filter((i) => i.id !== itemId) }
                  : d
              ),
              updatedAt: Date.now(),
            }
          : trip
      )
    );
  }, []);

  const reorderItems = useCallback(
    (tripId: string, dayId: string, newItems: ItineraryItem[]) => {
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                days: trip.days.map((d) =>
                  d.id === dayId ? { ...d, items: newItems } : d
                ),
                updatedAt: Date.now(),
              }
            : trip
        )
      );
    },
    []
  );

  const sortDayByTime = useCallback((tripId: string, dayId: string) => {
    setTrips((prev) =>
      prev.map((trip) =>
        trip.id === tripId
          ? {
              ...trip,
              days: trip.days.map((d) =>
                d.id === dayId ? { ...d, items: sortItemsByTime(d.items) } : d
              ),
              updatedAt: Date.now(),
            }
          : trip
      )
    );
  }, []);

  const importTrip = useCallback((rawTrip: Trip) => {
    const sanitized: Trip = {
      id: createId('trip'),
      name: String(rawTrip.name || '匯入的旅程'),
      startDate: typeof rawTrip.startDate === 'string' ? rawTrip.startDate : '',
      days:
        Array.isArray(rawTrip.days) && rawTrip.days.length > 0
          ? rawTrip.days.map((d) => ({
              id: createId('day'),
              title: String(d.title || ''),
              items: Array.isArray(d.items)
                ? d.items.map((item) => ({
                    id: createId('item'),
                    time: String(item.time || '09:00'),
                    endTime: item.endTime ? String(item.endTime) : undefined,
                    location: String(item.location || '未命名地點'),
                    notes: String(item.notes || ''),
                  }))
                : [],
            }))
          : [{ id: createId('day'), title: '', items: [] }],
      updatedAt: Date.now(),
    };
    setTrips((prev) => [sanitized, ...prev]);
    setActiveTripId(sanitized.id);
    setActiveDayId(sanitized.days[0].id);
  }, []);

  const resetSampleTrips = useCallback(() => {
    setTrips(DEFAULT_TRIPS);
    setActiveTripId(DEFAULT_TRIPS[0].id);
    setActiveDayId(DEFAULT_TRIPS[0].days[0].id);
  }, []);

  return {
    trips,
    activeTrip,
    activeDay,
    selectTrip,
    selectDay,
    createTrip,
    updateTripMeta,
    deleteTrip,
    addDay,
    updateDayTitle,
    deleteDay,
    reorderDays,
    addItem,
    updateItem,
    deleteItem,
    reorderItems,
    sortDayByTime,
    importTrip,
    resetSampleTrips,
  };
}
