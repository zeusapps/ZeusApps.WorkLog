import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it } from "vitest";
import { DisplayFormat } from "./display-format";

afterEach(() => TestBed.resetTestingModule());

describe("DisplayFormat", () => {
  it("formats dates and times in the reporting timezone", () => {
    const format = TestBed.inject(DisplayFormat);
    expect(format.timezone()).toBe("UTC");
    // 23:30 UTC on 14 Nov is already 15 Nov in Warsaw (UTC+1).
    const instant = "2026-11-14T23:30:00Z";
    expect(format.formatDate(instant)).toBe("14 Nov 2026");
    expect(format.formatTime(instant)).toBe("23:30");
    format.timezone.set("Europe/Warsaw");
    expect(format.formatDate(instant)).toBe("15 Nov 2026");
    expect(format.formatTime(instant)).toBe("00:30");
  });

  it("falls back to the raw value for a date and to an empty time when the value or the zone is invalid", () => {
    const format = TestBed.inject(DisplayFormat);
    expect(format.formatDate("not a date")).toBe("not a date");
    expect(format.formatTime("not a date")).toBe("");
    format.timezone.set("Not/AZone");
    expect(format.formatDate("2026-11-14T10:00:00Z")).toBe("2026-11-14T10:00:00Z");
    expect(format.formatTime("2026-11-14T10:00:00Z")).toBe("");
  });

  it("labels the recorded statuses", () => {
    const format = TestBed.inject(DisplayFormat);
    expect(format.statusLabel("done")).toBe("Recorded done");
    expect(format.statusLabel("started")).toBe("Recorded start");
    expect(format.statusLabel("in_progress")).toBe("In progress");
    expect(format.statusLabel("anything")).toBe("In progress");
  });
});
