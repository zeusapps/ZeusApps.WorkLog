import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { localDate } from "../api";

/** The reporting timezone and the date, time and status text shown in it. */
export function withDisplay() {
  return signalStoreFeature(
    withState({ timezone: "UTC" }),
    withMethods((store) => ({
      setTimezone(zone: string) {
        patchState(store, { timezone: zone });
      },
      statusLabel(status: string) {
        return status === "done"
          ? "Recorded done"
          : status === "started"
            ? "Recorded start"
            : "In progress";
      },
      formatDate(value: string) {
        try {
          return new Intl.DateTimeFormat("en-GB", {
            timeZone: store.timezone(),
            day: "numeric",
            month: "short",
            year: "numeric",
          }).format(new Date(value));
        } catch {
          return value;
        }
      },
      formatTime(value: string) {
        try {
          return new Intl.DateTimeFormat("en-GB", {
            timeZone: store.timezone(),
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(value));
        } catch {
          return "";
        }
      },
      formatDateTime(value: string) {
        try {
          return new Intl.DateTimeFormat(undefined, {
            timeZone: store.timezone(),
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(value));
        } catch {
          return value;
        }
      },
      day(value: string) {
        try {
          return localDate(new Date(value), store.timezone());
        } catch {
          return value.slice(0, 10);
        }
      },
    })),
  );
}
