import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Timestamp,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { ItineraryItem, Trip, TripDay } from '../types/itinerary';
import { OperationType, handleFirestoreError } from '../utils/firestoreErrors';
import { createId, sortItemsByTime } from '../utils/itineraryUtils';

interface RawTripDoc {
  name: string;
  startDate: string;
  ownerId: string;
  memberIds: string[];
  inviteCode?: string;
  updatedAt?: Timestamp;
}

interface RawDayDoc {
  title: string;
  order: number;
}

interface RawItemDoc {
  dayId: string;
  order: number;
  time: string;
  endTime?: string;
  location: string;
  notes: string;
}

const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRandomCode(): string {
  let result = '';
  for (let i = 0; i < 8; i += 1) {
    result += INVITE_CHARS.charAt(Math.floor(Math.random() * INVITE_CHARS.length));
  }
  return result;
}

function sanitizeTime(value: string | undefined, fallback = '09:00'): string {
  const trimmed = (value || '').trim();
  return /^\d{2}:\d{2}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeEndTime(value: string | undefined): string {
  const trimmed = (value || '').trim();
  return /^\d{2}:\d{2}$/.test(trimmed) ? trimmed : '';
}

function sanitizeStartDate(value: string | undefined): string {
  const trimmed = (value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

export function useFirestoreTrips(user: User | null, authReady: boolean) {
  const uid = user?.uid ?? null;

  const [tripMetas, setTripMetas] = useState<
    Array<{
      id: string;
      name: string;
      startDate: string;
      ownerId: string;
      memberIds: string[];
      inviteCode?: string;
      updatedAt: number;
    }>
  >([]);
  const [tripsLoading, setTripsLoading] = useState(false);

  const [activeTripId, setActiveTripId] = useState<string>('');
  const [activeDayId, setActiveDayId] = useState<string>('');

  const [serverDays, setServerDays] = useState<Array<{ id: string; title: string; order: number }>>([]);
  const [serverItems, setServerItems] = useState<
    Array<{ id: string; dayId: string; order: number; time: string; endTime?: string; location: string; notes: string }>
  >([]);
  const [subcollectionsLoading, setSubcollectionsLoading] = useState(false);

  // Optimistic drag states to keep Reorder.Group 60fps and debounce Firestore batch writes
  const [optimisticDays, setOptimisticDays] = useState<Array<{ id: string; title: string; order: number }> | null>(null);
  const [optimisticItems, setOptimisticItems] = useState<
    Array<{ id: string; dayId: string; order: number; time: string; endTime?: string; location: string; notes: string }> | null
  >(null);

  const dayReorderTimerRef = useRef<number | null>(null);
  const itemReorderTimerRef = useRef<number | null>(null);
  const serverDaysRef = useRef(serverDays);
  const serverItemsRef = useRef(serverItems);
  serverDaysRef.current = serverDays;
  serverItemsRef.current = serverItems;

  // Clear timers & state on sign-out
  useEffect(() => {
    if (!uid) {
      setTripMetas([]);
      setServerDays([]);
      setServerItems([]);
      setOptimisticDays(null);
      setOptimisticItems(null);
      setActiveTripId('');
      setActiveDayId('');
      setTripsLoading(false);
      setSubcollectionsLoading(false);
    }
  }, [uid]);

  // 1. Subscribe to user's trips (owned or shared)
  useEffect(() => {
    if (!authReady || !uid) return;
    setTripsLoading(true);
    const tripsQuery = query(
      collection(db, 'trips'),
      where('memberIds', 'array-contains', uid),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      tripsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as RawTripDoc;
          return {
            id: docSnap.id,
            name: data.name || '未命名旅程',
            startDate: data.startDate || '',
            ownerId: data.ownerId,
            memberIds: Array.isArray(data.memberIds) ? data.memberIds : [data.ownerId],
            inviteCode: data.inviteCode || '',
            updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
          };
        });
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        setTripMetas(list);
        setTripsLoading(false);

        setActiveTripId((prev) => {
          if (prev && list.some((t) => t.id === prev)) return prev;
          return list[0]?.id ?? '';
        });
      },
      (error) => {
        setTripsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'trips');
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 2. Subscribe to active trip's days & items
  useEffect(() => {
    if (!authReady || !uid || !activeTripId) {
      setServerDays([]);
      setServerItems([]);
      setOptimisticDays(null);
      setOptimisticItems(null);
      return;
    }

    setSubcollectionsLoading(true);
    setOptimisticDays(null);
    setOptimisticItems(null);

    const daysPath = `trips/${activeTripId}/days`;
    const itemsPath = `trips/${activeTripId}/items`;

    const daysQuery = query(
      collection(db, 'trips', activeTripId, 'days'),
      orderBy('order', 'asc'),
      limit(50)
    );

    const itemsQuery = query(
      collection(db, 'trips', activeTripId, 'items'),
      orderBy('order', 'asc'),
      limit(300)
    );

    let daysLoaded = false;
    let itemsLoaded = false;
    const markDone = () => {
      if (daysLoaded && itemsLoaded) {
        setSubcollectionsLoading(false);
      }
    };

    const unsubDays = onSnapshot(
      daysQuery,
      (snap) => {
        const nextDays = snap.docs.map((d) => {
          const data = d.data() as RawDayDoc;
          return {
            id: d.id,
            title: data.title || '',
            order: typeof data.order === 'number' ? data.order : 0,
          };
        });
        setServerDays(nextDays);
        setOptimisticDays(null);
        setActiveDayId((prev) => {
          if (prev && nextDays.some((d) => d.id === prev)) return prev;
          return nextDays[0]?.id ?? '';
        });
        daysLoaded = true;
        markDone();
      },
      (error) => {
        setSubcollectionsLoading(false);
        handleFirestoreError(error, OperationType.LIST, daysPath);
      }
    );

    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        const nextItems = snap.docs.map((d) => {
          const data = d.data() as RawItemDoc;
          return {
            id: d.id,
            dayId: data.dayId,
            order: typeof data.order === 'number' ? data.order : 0,
            time: data.time || '09:00',
            endTime: data.endTime || undefined,
            location: data.location || '',
            notes: data.notes || '',
          };
        });
        setServerItems(nextItems);
        setOptimisticItems(null);
        itemsLoaded = true;
        markDone();
      },
      (error) => {
        setSubcollectionsLoading(false);
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      }
    );

    return () => {
      unsubDays();
      unsubItems();
    };
  }, [authReady, uid, activeTripId]);

  const effectiveDays = optimisticDays ?? serverDays;
  const effectiveItems = optimisticItems ?? serverItems;

  const trips: Trip[] = useMemo(() => {
    return tripMetas.map((meta) => {
      if (meta.id !== activeTripId) {
        return {
          id: meta.id,
          name: meta.name,
          startDate: meta.startDate,
          ownerId: meta.ownerId,
          memberIds: meta.memberIds,
          inviteCode: meta.inviteCode,
          updatedAt: meta.updatedAt,
          days: [],
        };
      }
      const itemsByDay = new Map<string, ItineraryItem[]>();
      effectiveItems.forEach((item) => {
        const arr = itemsByDay.get(item.dayId) ?? [];
        arr.push({
          id: item.id,
          time: item.time,
          endTime: item.endTime || undefined,
          location: item.location,
          notes: item.notes,
        });
        itemsByDay.set(item.dayId, arr);
      });

      const assembledDays: TripDay[] = effectiveDays.map((d) => ({
        id: d.id,
        title: d.title,
        items: itemsByDay.get(d.id) ?? [],
      }));

      return {
        id: meta.id,
        name: meta.name,
        startDate: meta.startDate,
        ownerId: meta.ownerId,
        memberIds: meta.memberIds,
        inviteCode: meta.inviteCode,
        updatedAt: meta.updatedAt,
        days: assembledDays,
      };
    });
  }, [tripMetas, activeTripId, effectiveDays, effectiveItems]);

  const activeTrip = trips.find((t) => t.id === activeTripId) ?? trips[0];
  const activeDay =
    activeTrip?.days.find((d) => d.id === activeDayId) ?? activeTrip?.days[0];

  const selectTrip = useCallback((tripId: string) => {
    setActiveTripId(tripId);
    setActiveDayId('');
  }, []);

  const selectDay = useCallback((dayId: string) => {
    setActiveDayId(dayId);
  }, []);

  const createTrip = useCallback(
    async (name: string, startDate: string, dayCount: number) => {
      if (!uid) return null;
      const safeCount = Math.max(1, Math.min(30, dayCount));
      const tripId = createId('trip');
      const safeName = name.trim().slice(0, 120) || '未命名旅程';
      const safeDate = sanitizeStartDate(startDate);
      const batch = writeBatch(db);

      const tripRef = doc(db, 'trips', tripId);
      batch.set(tripRef, {
        name: safeName,
        startDate: safeDate,
        ownerId: uid,
        memberIds: [uid],
        inviteCode: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      let firstDayId = '';
      for (let i = 0; i < safeCount; i += 1) {
        const dayId = createId('day');
        if (i === 0) firstDayId = dayId;
        batch.set(doc(db, 'trips', tripId, 'days', dayId), {
          title: '',
          order: i,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        setActiveTripId(tripId);
        setActiveDayId(firstDayId);
        return tripId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `trips/${tripId}`);
      }
    },
    [uid]
  );

  const importTrip = useCallback(
    async (rawTrip: Trip) => {
      if (!uid) return;
      const tripId = createId('trip');
      const safeName = String(rawTrip.name || '匯入的旅程').trim().slice(0, 120) || '匯入的旅程';
      const safeDate = sanitizeStartDate(rawTrip.startDate);
      const sourceDays =
        Array.isArray(rawTrip.days) && rawTrip.days.length > 0
          ? rawTrip.days.slice(0, 30)
          : [{ id: createId('day'), title: '', items: [] }];

      const batch = writeBatch(db);
      batch.set(doc(db, 'trips', tripId), {
        name: safeName,
        startDate: safeDate,
        ownerId: uid,
        memberIds: [uid],
        inviteCode: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      let firstDayId = '';
      let writeCount = 1;

      sourceDays.forEach((d, dayIndex) => {
        const dayId = createId('day');
        if (dayIndex === 0) firstDayId = dayId;
        batch.set(doc(db, 'trips', tripId, 'days', dayId), {
          title: String(d.title || '').trim().slice(0, 120),
          order: dayIndex,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        writeCount += 1;

        const items = Array.isArray(d.items) ? d.items : [];
        items.forEach((item, itemIndex) => {
          if (writeCount >= 480) return;
          const itemId = createId('item');
          batch.set(doc(db, 'trips', tripId, 'items', itemId), {
            dayId,
            order: itemIndex,
            time: sanitizeTime(item.time),
            endTime: sanitizeEndTime(item.endTime),
            location: String(item.location || '未命名地點').trim().slice(0, 200) || '未命名地點',
            notes: String(item.notes || '').trim().slice(0, 2000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          writeCount += 1;
        });
      });

      try {
        await batch.commit();
        setActiveTripId(tripId);
        setActiveDayId(firstDayId);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `trips/${tripId}`);
      }
    },
    [uid]
  );

  const updateTripMeta = useCallback(
    async (tripId: string, updates: { name?: string; startDate?: string }) => {
      if (!uid) return;
      const meta = tripMetas.find((t) => t.id === tripId);
      if (!meta) return;

      const nextName =
        updates.name !== undefined
          ? updates.name.trim().slice(0, 120) || meta.name
          : meta.name;
      const nextDate =
        updates.startDate !== undefined
          ? sanitizeStartDate(updates.startDate)
          : meta.startDate;

      if (nextName === meta.name && nextDate === meta.startDate) return;

      const path = `trips/${tripId}`;
      try {
        await updateDoc(doc(db, 'trips', tripId), {
          name: nextName,
          startDate: nextDate,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, tripMetas]
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      if (!uid) return;
      const meta = tripMetas.find((t) => t.id === tripId);
      if (!meta || meta.ownerId !== uid) return;

      const path = `trips/${tripId}`;
      try {
        const [daysSnap, itemsSnap] = await Promise.all([
          getDocs(query(collection(db, 'trips', tripId, 'days'), limit(100))),
          getDocs(query(collection(db, 'trips', tripId, 'items'), limit(400))),
        ]);

        const batch = writeBatch(db);
        itemsSnap.docs.forEach((d) => batch.delete(d.ref));
        daysSnap.docs.forEach((d) => batch.delete(d.ref));
        if (meta.inviteCode && meta.inviteCode.length === 8) {
          batch.delete(doc(db, 'tripInvites', meta.inviteCode));
        }
        batch.delete(doc(db, 'trips', tripId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid, tripMetas]
  );

  const addDay = useCallback(
    async (tripId: string) => {
      if (!uid) return;
      const dayId = createId('day');
      const maxOrder = serverDaysRef.current.reduce((max, d) => Math.max(max, d.order), -1);
      const path = `trips/${tripId}/days/${dayId}`;
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'trips', tripId, 'days', dayId), {
          title: '',
          order: maxOrder + 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setActiveDayId(dayId);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateDayTitle = useCallback(
    async (tripId: string, dayId: string, title: string) => {
      if (!uid) return;
      const safeTitle = title.trim().slice(0, 120);
      const current = serverDaysRef.current.find((d) => d.id === dayId);
      if (current && current.title === safeTitle) return;

      const path = `trips/${tripId}/days/${dayId}`;
      try {
        await updateDoc(doc(db, 'trips', tripId, 'days', dayId), {
          title: safeTitle,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteDay = useCallback(
    async (tripId: string, dayId: string) => {
      if (!uid || serverDaysRef.current.length <= 1) return;
      const path = `trips/${tripId}/days/${dayId}`;
      try {
        const batch = writeBatch(db);
        serverItemsRef.current
          .filter((item) => item.dayId === dayId)
          .forEach((item) => {
            batch.delete(doc(db, 'trips', tripId, 'items', item.id));
          });
        batch.delete(doc(db, 'trips', tripId, 'days', dayId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const reorderDays = useCallback(
    (tripId: string, newDays: TripDay[]) => {
      if (!uid) return;
      const mapped = newDays.map((d, idx) => ({
        id: d.id,
        title: d.title,
        order: idx,
      }));
      setOptimisticDays(mapped);

      if (dayReorderTimerRef.current !== null) {
        window.clearTimeout(dayReorderTimerRef.current);
      }

      dayReorderTimerRef.current = window.setTimeout(async () => {
        dayReorderTimerRef.current = null;
        const currentServer = serverDaysRef.current;
        const batch = writeBatch(db);
        let changed = 0;

        mapped.forEach((d) => {
          const prev = currentServer.find((s) => s.id === d.id);
          if (!prev || prev.order !== d.order) {
            batch.update(doc(db, 'trips', tripId, 'days', d.id), {
              order: d.order,
              updatedAt: serverTimestamp(),
            });
            changed += 1;
          }
        });

        if (changed === 0) return;
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `trips/${tripId}/days`);
        }
      }, 650);
    },
    [uid]
  );

  const addItem = useCallback(
    async (
      tripId: string,
      dayId: string,
      payload: Omit<ItineraryItem, 'id'>,
      insertChronologically = false
    ) => {
      if (!uid) return;
      const itemId = createId('item');
      const dayItems = serverItemsRef.current.filter((i) => i.dayId === dayId);
      const cleanTime = sanitizeTime(payload.time);
      const cleanEndTime = sanitizeEndTime(payload.endTime);
      const cleanLocation = payload.location.trim().slice(0, 200) || '未命名地點';
      const cleanNotes = payload.notes.trim().slice(0, 2000);
      const path = `trips/${tripId}/items/${itemId}`;

      try {
        const batch = writeBatch(db);
        if (insertChronologically && dayItems.length > 0) {
          const combined = sortItemsByTime([
            ...dayItems,
            {
              id: itemId,
              time: cleanTime,
              endTime: cleanEndTime || undefined,
              location: cleanLocation,
              notes: cleanNotes,
            },
          ]);
          combined.forEach((entry, idx) => {
            if (entry.id === itemId) {
              batch.set(doc(db, 'trips', tripId, 'items', itemId), {
                dayId,
                order: idx,
                time: cleanTime,
                endTime: cleanEndTime,
                location: cleanLocation,
                notes: cleanNotes,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              const existing = dayItems.find((d) => d.id === entry.id);
              if (existing && existing.order !== idx) {
                batch.update(doc(db, 'trips', tripId, 'items', entry.id), {
                  order: idx,
                  updatedAt: serverTimestamp(),
                });
              }
            }
          });
        } else {
          const maxOrder = dayItems.reduce((max, i) => Math.max(max, i.order), -1);
          batch.set(doc(db, 'trips', tripId, 'items', itemId), {
            dayId,
            order: maxOrder + 1,
            time: cleanTime,
            endTime: cleanEndTime,
            location: cleanLocation,
            notes: cleanNotes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateItem = useCallback(
    async (
      tripId: string,
      dayId: string,
      itemId: string,
      updates: Omit<ItineraryItem, 'id'>,
      targetDayId?: string
    ) => {
      if (!uid) return;
      const nextDayId = targetDayId && targetDayId !== dayId ? targetDayId : dayId;
      const current = serverItemsRef.current.find((i) => i.id === itemId);
      let nextOrder = current?.order ?? 0;

      if (nextDayId !== dayId) {
        const destItems = serverItemsRef.current.filter((i) => i.dayId === nextDayId);
        nextOrder = destItems.reduce((max, i) => Math.max(max, i.order), -1) + 1;
      }

      const path = `trips/${tripId}/items/${itemId}`;
      try {
        await updateDoc(doc(db, 'trips', tripId, 'items', itemId), {
          dayId: nextDayId,
          order: nextOrder,
          time: sanitizeTime(updates.time),
          endTime: sanitizeEndTime(updates.endTime),
          location: updates.location.trim().slice(0, 200) || '未命名地點',
          notes: updates.notes.trim().slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteItem = useCallback(
    async (tripId: string, _dayId: string, itemId: string) => {
      if (!uid) return;
      const path = `trips/${tripId}/items/${itemId}`;
      try {
        await deleteDoc(doc(db, 'trips', tripId, 'items', itemId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const restoreDayItems = useCallback(
    async (tripId: string, dayId: string, items: ItineraryItem[]) => {
      if (!uid) return;
      const batch = writeBatch(db);
      items.forEach((item, idx) => {
        batch.set(doc(db, 'trips', tripId, 'items', item.id), {
          dayId,
          order: idx,
          time: sanitizeTime(item.time),
          endTime: sanitizeEndTime(item.endTime),
          location: item.location.trim().slice(0, 200) || '未命名地點',
          notes: item.notes.trim().slice(0, 2000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `trips/${tripId}/items`);
      }
    },
    [uid]
  );

  const reorderItems = useCallback(
    (tripId: string, dayId: string, newDayItems: ItineraryItem[]) => {
      if (!uid) return;
      const base = optimisticItems ?? serverItemsRef.current;
      const otherItems = base.filter((i) => i.dayId !== dayId);
      const updatedDayItems = newDayItems.map((item, idx) => ({
        id: item.id,
        dayId,
        order: idx,
        time: item.time,
        endTime: item.endTime,
        location: item.location,
        notes: item.notes,
      }));
      setOptimisticItems([...otherItems, ...updatedDayItems]);

      if (itemReorderTimerRef.current !== null) {
        window.clearTimeout(itemReorderTimerRef.current);
      }

      itemReorderTimerRef.current = window.setTimeout(async () => {
        itemReorderTimerRef.current = null;
        const currentServer = serverItemsRef.current;
        const batch = writeBatch(db);
        let changed = 0;

        updatedDayItems.forEach((item) => {
          const prev = currentServer.find((s) => s.id === item.id);
          if (!prev || prev.order !== item.order || prev.dayId !== item.dayId) {
            batch.update(doc(db, 'trips', tripId, 'items', item.id), {
              order: item.order,
              updatedAt: serverTimestamp(),
            });
            changed += 1;
          }
        });

        if (changed === 0) return;
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `trips/${tripId}/items`);
        }
      }, 650);
    },
    [uid, optimisticItems]
  );

  const sortDayByTime = useCallback(
    async (tripId: string, dayId: string) => {
      if (!uid) return;
      const dayItems = serverItemsRef.current.filter((i) => i.dayId === dayId);
      const sorted = sortItemsByTime(dayItems);
      const batch = writeBatch(db);
      let changed = 0;

      sorted.forEach((item, idx) => {
        const prev = dayItems.find((d) => d.id === item.id);
        if (prev && prev.order !== idx) {
          batch.update(doc(db, 'trips', tripId, 'items', item.id), {
            order: idx,
            updatedAt: serverTimestamp(),
          });
          changed += 1;
        }
      });

      if (changed === 0) return;
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `trips/${tripId}/items`);
      }
    },
    [uid]
  );

  const generateInviteCode = useCallback(
    async (tripId: string) => {
      if (!uid) return '';
      const meta = tripMetas.find((t) => t.id === tripId);
      if (!meta || meta.ownerId !== uid) return '';

      const newCode = generateRandomCode();
      const batch = writeBatch(db);

      if (meta.inviteCode && meta.inviteCode.length === 8) {
        batch.delete(doc(db, 'tripInvites', meta.inviteCode));
      }

      batch.set(doc(db, 'tripInvites', newCode), {
        tripId,
        ownerId: uid,
        tripName: meta.name.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'trips', tripId), {
        inviteCode: newCode,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        return newCode;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `tripInvites/${newCode}`);
      }
    },
    [uid, tripMetas]
  );

  const revokeInviteCode = useCallback(
    async (tripId: string) => {
      if (!uid) return;
      const meta = tripMetas.find((t) => t.id === tripId);
      if (!meta || meta.ownerId !== uid || !meta.inviteCode) return;

      const batch = writeBatch(db);
      if (meta.inviteCode.length === 8) {
        batch.delete(doc(db, 'tripInvites', meta.inviteCode));
      }
      batch.update(doc(db, 'trips', tripId), {
        inviteCode: '',
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `trips/${tripId}`);
      }
    },
    [uid, tripMetas]
  );

  const joinTripByInviteCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message: string; tripId?: string }> => {
      if (!uid) return { ok: false, message: '請先登入 Google 帳號。' };
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{8}$/.test(code)) {
        return { ok: false, message: '邀請碼格式不正確，請輸入 8 碼英數字。' };
      }

      try {
        const inviteSnap = await getDoc(doc(db, 'tripInvites', code));
        if (!inviteSnap.exists()) {
          return { ok: false, message: '找不到此邀請碼，或邀請連結已失效。' };
        }
        const inviteData = inviteSnap.data() as { tripId: string; tripName: string };
        const tripId = inviteData.tripId;

        if (tripMetas.some((t) => t.id === tripId)) {
          setActiveTripId(tripId);
          return { ok: true, message: `您已加入「${inviteData.tripName}」`, tripId };
        }

        await updateDoc(doc(db, 'trips', tripId), {
          memberIds: arrayUnion(uid),
          lastJoinedCode: code,
          updatedAt: serverTimestamp(),
        });

        setActiveTripId(tripId);
        return { ok: true, message: `成功加入共同編輯「${inviteData.tripName}」`, tripId };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
          return { ok: false, message: '無法加入此旅程，可能協作者人數已達上限（10 人）或邀請碼已更新。' };
        }
        handleFirestoreError(error, OperationType.UPDATE, 'trips');
      }
    },
    [uid, tripMetas]
  );

  const removeMember = useCallback(
    async (tripId: string, memberUid: string) => {
      if (!uid) return;
      const meta = tripMetas.find((t) => t.id === tripId);
      if (!meta || meta.ownerId !== uid || memberUid === uid) return;

      try {
        await updateDoc(doc(db, 'trips', tripId), {
          memberIds: arrayRemove(memberUid),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `trips/${tripId}`);
      }
    },
    [uid, tripMetas]
  );

  return {
    trips,
    activeTrip,
    activeDay,
    isLoading: tripsLoading || (Boolean(activeTripId) && subcollectionsLoading),
    selectTrip,
    selectDay,
    createTrip,
    importTrip,
    updateTripMeta,
    deleteTrip,
    addDay,
    updateDayTitle,
    deleteDay,
    reorderDays,
    addItem,
    updateItem,
    deleteItem,
    restoreDayItems,
    reorderItems,
    sortDayByTime,
    generateInviteCode,
    revokeInviteCode,
    joinTripByInviteCode,
    removeMember,
  };
}
