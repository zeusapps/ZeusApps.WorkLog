import { Injectable, signal } from "@angular/core";

/** The Archive name filter, kept across view switches until the page is reloaded. */
@Injectable({ providedIn: "root" })
export class ArchiveState {
  readonly filter = signal("");
}
