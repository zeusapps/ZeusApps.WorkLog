import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardShell } from "./components/dashboard-shell";
import { AppStore } from "./state/app-store";
import { seed } from "./state/app-store.testing";

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

function setup() {
  TestBed.configureTestingModule({
    imports: [DashboardShell],
    providers: [{ provide: Router, useValue: { events: new Subject(), navigate: vi.fn().mockResolvedValue(true), parseUrl: () => ({ queryParams: {} }), url: "/history" } }],
  });
  const fixture = TestBed.createComponent(DashboardShell);
  const store = TestBed.inject(AppStore);
  seed({ detail: { id: "work-a", title: "DEP-12", repository: "local:one" } });
  fixture.detectChanges();
  return { fixture, store, element: fixture.nativeElement as HTMLElement };
}

describe("DetailDrawer preparation", () => {
  it("keeps backdrop and close-button events connected to the close intent", () => {
    const { fixture, store, element } = setup();
    element.querySelector<HTMLElement>(".detail-backdrop")!.click();
    expect(store.detail()).toBeNull();

    seed({ detail: { id: "work-b", title: "other", repository: "local:two" } });
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[aria-label="Close activity detail"]')!.click();
    expect(store.detail()).toBeNull();
    fixture.destroy();
  });

  it("uses DashboardShell's one document keyboard dispatcher and preserves detail-first Escape handling", () => {
    const { fixture, store } = setup();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(store.detail()).toBeNull();
    fixture.destroy();
  });
});
