export interface ItineraryItem {
  id: string;
  time: string;
  endTime?: string;
  location: string;
  notes: string;
}

export interface TripDay {
  id: string;
  title: string;
  items: ItineraryItem[];
}

export interface Trip {
  id: string;
  name: string;
  startDate: string;
  days: TripDay[];
  updatedAt: number;
  ownerId?: string;
  memberIds?: string[];
  inviteCode?: string;
}
