import { NgTemplateOutlet } from "@angular/common";
import { Component, computed, inject, input, output, untracked } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { humanize } from "../api";
import { Board } from "../board";
import { TicketList } from "../components/ticket-list";
import { dailyBlockers, dailyText, dailyToday, dayLabel, digestFor, digestIndex, LinePresentation, linePresentation, noBlockers, noSummary } from "../daily";
import { DailyItem } from "../models";
import { AppStore } from "../state/app-store";

/**
 * The Daily view: the last recorded day and the work in motion today, with the copy controls. The data is the store's (`withDaily`);
 * the lines of Today are derived here from the board, which the shell owns until the board moves into the store.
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

  /** The unfiltered board, or null until the Ongoing rows for the selection have loaded; the view also waits for the activity. */
  readonly board = input.required<Board | null>();
  /** The saved priority order of board cards, by card key. */
  readonly boardOrder = input<readonly string[]>([]);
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
  readonly todayView = computed(() => {
    const data = this.data();
    const board = this.board();
    return data && board && this.store.activityReady()
      ? dailyToday(board, data.before, data.digest.today, { zone: untracked(() => this.store.timezone()), order: this.boardOrder() })
      : null;
  });
  /** The agent digests of the loaded view, indexed by the observations they cover. */
  readonly digests = computed(() => digestIndex(this.data()?.digest.digests));
  /** The bullets each line shows, by line object: its matched digest's lists, or its latest summary as one Done bullet. */
  readonly presentations = computed(() => {
    const index = this.digests();
    const data = this.data();
    const lines = [...(data?.digest.items ?? []), ...(this.todayView()?.items.flatMap((entry) => (entry.line ? [entry.line] : [])) ?? [])];
    return new Map<DailyItem, LinePresentation>(lines.map((line) => [line, linePresentation(digestFor(index, line), line.primary.summary)]));
  });
  /** The blockers recorded in the digests shown on Today lines, in Today's order. */
  readonly blockerGroups = computed(() => {
    const today = this.todayView();
    return today ? dailyBlockers(today.items, this.digests()) : null;
  });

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
