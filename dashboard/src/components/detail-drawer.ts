import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Output, inject } from "@angular/core";
import { AppStore } from "../state/app-store";
import { Change } from "../models";
import { TicketList } from "./ticket-list";
import { branchUrl, repositoryUrl } from "../links";
import { openExternal } from "../external-link";
import { elapsed, humanize } from "../api";

@Component({
  selector: "detail-drawer",
  standalone: true,
  imports: [CommonModule, TicketList],
  templateUrl: "./detail-drawer.html",
  styleUrl: "./detail-drawer.scss",
  host: { class: "detail-drawer-host" },
})
export class DetailDrawer {
  readonly store = inject(AppStore);
  @Output() readonly openChange = new EventEmitter<Change>();
  readonly branchUrl = branchUrl;
  readonly repositoryUrl = repositoryUrl;
  openExternal(event: Event, url: string) {
    openExternal(event, url).catch((error) => this.store.reportError(error));
  }
  readonly elapsed = elapsed;
  readonly humanize = humanize;

  /** App's single document listener delegates detail-first Escape and Tab handling here. */
  handleKeyboard(event: KeyboardEvent): void {
    const modal = document.querySelector<HTMLElement>(".activity-detail");
    if (event.key === "Escape") {
      if (!event.isComposing) this.store.closeDetail();
      return;
    }
    if (event.key !== "Tab" || !modal) return;
    const nodes = Array.from(modal.querySelectorAll<HTMLElement>(
      'button:not([disabled]),a[href],input:not([disabled]),textarea,select,[tabindex="0"]',
    )).filter((element) => element.getClientRects().length > 0);
    const first = nodes[0], last = nodes.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
      last.focus(); event.preventDefault();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === modal)) {
      first.focus(); event.preventDefault();
    }
  }
}
