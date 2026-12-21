export type Service = "pointToPoint" | "hourly";
export type Timing = "scheduled" | "onDemand";

// Preserve incomplete input and inactive fields when switching modes.
export interface Trip {
  service: Service;
  timing: Timing;
  pickup: string;
  destination: string;
  hours: string;
  date: string;
  time: string;
  passengers: string;
  luggage: string;
}
