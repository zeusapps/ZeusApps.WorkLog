import { Type } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { vi } from "vitest";
import { DashboardCoordinator } from "./dashboard-coordinator";
import { AppStore } from "./state/app-store";
import { seed } from "./state/app-store.testing";

/** A router that records navigation and reports `url` as the current address. */
export function routerStub(url: string) {
  return { events: new Subject<unknown>(), navigate: vi.fn().mockResolvedValue(true), parseUrl: () => ({ queryParams: {} }), url };
}

/**
 * Mounts one view or component (or the shell) over the real root store, then seeds the store with `state`.
 * A component below the shell gets no coordinator, so nothing registers a preferences adapter for it.
 */
export function mount<T>(component: Type<T>, options: { url?: string; state?: Parameters<typeof seed>[0]; ready?: boolean } = {}) {
  const router = routerStub(options.url ?? "/ongoing");
  TestBed.configureTestingModule({ imports: [component], providers: [{ provide: Router, useValue: router }] });
  const fixture = TestBed.createComponent(component);
  const store = TestBed.inject(AppStore);
  if (options.state) seed(options.state);
  if (options.ready) store.setReady(true);
  return { fixture, component: fixture.componentInstance, element: fixture.nativeElement as HTMLElement, store, router };
}

/** A ready preferences adapter. Without one the store saves nothing, so a check of a save (or of no save) is empty. */
export function registerPreferencesStub(routeToSave = "/ongoing") {
  TestBed.inject(AppStore).registerPreferencesShell({ ready: () => true, routeToSave: () => routeToSave });
}

/** Attaches the coordinator to a browser that has no launch token and a visible page. */
export function attachCoordinator(hash = "") {
  const coordinator = TestBed.inject(DashboardCoordinator);
  coordinator.attach({
    readLaunchLocation: () => ({ hash, pathname: "/ongoing", search: "" }),
    removeLaunchFragment: vi.fn(),
    applyTheme: vi.fn(),
    isHidden: () => document.hidden,
  });
  return coordinator;
}
