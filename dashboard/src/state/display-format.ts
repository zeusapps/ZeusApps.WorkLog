import { Injectable, signal } from "@angular/core";

/** The reporting timezone and the date, time and status text shown in it. */
@Injectable({ providedIn: "root" })
export class DisplayFormat {
  readonly timezone = signal("UTC");

  statusLabel(status: string) {
    return status === "done"
      ? "Recorded done"
      : status === "started"
        ? "Recorded start"
        : "In progress";
  }

  formatDate(value: string) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: this.timezone(),
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(value));
    } catch {
      return value;
    }
  }

  formatTime(value: string) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: this.timezone(),
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value));
    } catch {
      return "";
    }
  }
}
