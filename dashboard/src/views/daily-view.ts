import { NgTemplateOutlet } from "@angular/common";
import { Component, inject, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { humanize } from "../api";
import { TicketList } from "../components/ticket-list";
import { dailyText, dayLabel, noBlockers, noSummary } from "../daily";
import { DailyItem } from "../models";
import { AppStore } from "../state/app-store";

/**
 * The Daily view: the last recorded day and the work in motion today, with the copy controls. Its data and shared projections come
 * directly from `AppStore`; navigation, copy and preference-change actions remain view interactions.
 */
@Component({
  selector: "daily-view",
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, TicketList],
  templateUrl: "./daily-view.html",
  styleUrl: "./daily-view.scss",
})
export class DailyView {
  protected readonly store = inject(AppStore);
  private readonly router = inject(Router);

  /** The copy format or the links choice changed: the shell saves the preference. */
  readonly remember = output<void>();

  readonly data = this.store.dailyData;
  readonly format = this.store.dailyFormat;
  readonly links = this.store.dailyLinks;
  readonly humanize = humanize;
  readonly dayLabel = dayLabel;
  readonly noSummary = noSummary;
  readonly noBlockers = noBlockers;

  /** What Today lists: the board, the current day's lines, and the saved priority order. */
  readonly todayView = this.store.todayView;
  readonly digests = this.store.digests;
  readonly presentations = this.store.presentations;
  readonly blockerGroups = this.store.blockerGroups;

  /** Moves to another recorded day through the URL, so back and forward work. */
  async stepDaily(day: string | null) {
    if (day) await this.router.navigate(["/daily"], { queryParams: { day } });
  }
  setFormat(value: unknown) {
    this.store.setDailyFormat(value);
    this.remember.emit();
  }
  setLinks(value: boolean) {
    this.store.setDailyLinks(value);
    this.remember.emit();
  }
  /** Copies the Yesterday, Today, and Blockers sections in the chosen format. */
  async copyDaily() {
    const data = this.data();
    const today = this.todayView();
    if (!data || !today) return;
    const text = dailyText({
      day: data.digest.day,
      yesterday: data.digest.items,
      today: today.items,
      format: this.format(),
      links: this.links(),
      digests: data.digest.digests,
    });
    await this.store.copy(text, "Copy this daily", "Daily copied.", true);
  }
  /** The heading of a digest line: a work item's title (a change name made readable), or an unlinked entry's own summary. */
  title(item: DailyItem) {
    if (item.id.startsWith("adhoc:")) return item.title.trim() || noSummary;
    return item.tickets.length ? item.title : humanize(item.title);
  }
  /** The bullets shown for a line (its digest's lists, or its latest summary as one Done bullet). */
  parts(line: DailyItem | null) {
    return line ? (this.presentations().get(line) ?? null) : null;
  }
}
