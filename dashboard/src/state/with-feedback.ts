import { DestroyRef, inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";

/** The text to copy by hand when the clipboard is unavailable. */
export interface ManualCopy {
  title: string;
  text: string;
  multiline: boolean;
}

/** How long the copy confirmation stays. */
export const copyToastMs = 3000;

/**
 * What the shell tells the user after an action: the copy confirmation, the manual-copy fallback and the notice.
 * Any view can call these intents; which message goes with which error stays with the shell's reporting policy.
 */
export function withFeedback() {
  return signalStoreFeature(
    withState({
      /** A short confirmation after a copy action. */
      copyToast: "",
      /** The text to copy by hand when the clipboard is unavailable; null when there is none. */
      manualCopy: null as ManualCopy | null,
      /** The dismissible notice of the last action. */
      notice: "",
    }),
    withMethods((store, destroyRef = inject(DestroyRef)) => {
      let toastTimer: ReturnType<typeof setTimeout> | undefined;
      destroyRef.onDestroy(() => clearTimeout(toastTimer));

      function showToast(text: string) {
        patchState(store, { copyToast: text });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => patchState(store, { copyToast: "" }), copyToastMs);
      }

      return {
        /** Copies the text, and confirms it with the toast; without clipboard access it offers the text for copying by hand. */
        async copy(text: string, title: string, done: string, multiline = false, isCurrent: () => boolean = () => true) {
          try {
            await navigator.clipboard.writeText(text);
            if (!isCurrent()) return;
            patchState(store, { manualCopy: null });
            showToast(done);
          } catch {
            if (!isCurrent()) return;
            patchState(store, { manualCopy: { title, text, multiline } });
          }
        },
        /** Closes the manual-copy fallback. */
        dismissCopy() {
          patchState(store, { manualCopy: null });
        },
        notify(text: string) {
          patchState(store, { notice: text });
        },
        clearNotice() {
          patchState(store, { notice: "" });
        },
      };
    }),
  );
}
