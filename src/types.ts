/**
 * Shared domain types used across the calendar-api service.
 */

export type TrafficLight = 'red' | 'yellow' | 'green';

export type StatusEvent = {
  readonly id: string;
  readonly summary: string;
  readonly start: string;
  readonly end: string;
  readonly attendeeCount: number;
  readonly colorId: string;
  readonly color: string;
};

export type StatusResult = {
  readonly status: TrafficLight;
  readonly now: string;
  readonly event: StatusEvent | null;
};

export type CategoryBucket = {
  readonly colorId: string;
  readonly label: string;
  readonly color: string;
  readonly minutes: number;
  readonly hours: number;
};

export type WeeklySummary = {
  readonly weekStart: string;
  readonly now: string;
  readonly timezone: string;
  readonly totalMinutes: number;
  readonly totalHours: number;
  readonly categories: readonly CategoryBucket[];
};
