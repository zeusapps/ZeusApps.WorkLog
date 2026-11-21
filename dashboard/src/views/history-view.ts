import { Component, inject, input, output } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { TicketList } from "../components/ticket-list";
import { Insight, Row } from "../models";
import { rangePresets } from "../range";
import { AppStore } from "../state/app-store";
import { elapsed, humanize } from "../api";

@Component({
  selector: "history-view",
  standalone: true,
  imports: [CommonModule, FormsModule, TicketList],
  templateUrl: "./history-view.html",
  styleUrl: "./history-view.scss",
})
export class HistoryView {
  protected readonly store = inject(AppStore);
  readonly versionLabel = input("");
  readonly itemSelected = output<{ item: Row | Insight; day?: string }>();
  readonly daySelected = output<string>();
  readonly remember = output<void>();
  readonly timezoneAccepted = output<void>();
  readonly rangePresets = rangePresets;
  readonly elapsed = elapsed;
  readonly humanize = humanize;
  async ticketChanged() { if (this.store.historyTicketChanged()) await this.controlsChanged(); }
  async clearTicket() { this.store.clearHistoryTicket(); await this.controlsChanged(); }
  async controlsChanged() { this.remember.emit(); await this.store.loadHistory(); }
  async selectPreset(days: 7 | 30 | 90) { this.store.selectHistoryPreset(days); this.remember.emit(); await this.store.loadHistory(); }
  async datesChanged() { if (!this.store.acceptHistoryDates()) return; this.remember.emit(); await this.store.loadHistory(); }
  async timezoneChanged() { if (await this.store.acceptHistoryTimezone()) this.timezoneAccepted.emit(); }
  async focusDay(date: string) { this.daySelected.emit(date); }
  async clearFocus() { this.store.clearHistoryDayFocus(); await this.store.loadHistory(); }
  openItem(item: Row | Insight, day?: string) { this.itemSelected.emit({ item, day }); }
}
