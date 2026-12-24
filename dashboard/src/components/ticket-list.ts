import { Component, inject, input } from "@angular/core";
import { openExternal } from "../external-link";
import { ticketTitle, ticketUrl } from "../links";
import type { Ticket } from "../models";
import { AppStore } from "../state/app-store";

/**
 * The tickets recorded for a work item, each with its link and a Copy ID action, and the ticket ID taken from a branch name.
 * Its host adds no box (`display: contents`), so the list flows in the container it is placed in.
 */
@Component({
  selector: "ticket-list",
  standalone: true,
  templateUrl: "./ticket-list.html",
  styles: ":host { display: contents; }",
})
export class TicketList {
  private readonly store = inject(AppStore);

  readonly tickets = input<readonly Ticket[] | null | undefined>();
  /** A ticket ID extracted from a branch name; its provider and site are unknown. */
  readonly extracted = input<string | null | undefined>();

  readonly ticketUrl = ticketUrl;
  readonly ticketTitle = ticketTitle;

  /** A ticket link opens through the shared external navigation (`external-link.ts`). */
  openExternal(event: Event, url: string) {
    openExternal(event, url).catch((error) => this.store.reportError(error));
  }
  copyTicket(id: string) {
    return this.store.copy(id, "Copy this ticket ID", "Ticket ID copied.");
  }
}
