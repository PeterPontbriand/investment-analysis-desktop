import { ref } from 'vue';

// Whether the Try it steps are open beside the screens: from the moment the
// person chooses Try it until they close the steps or leave the sample.
export const tryItDocked = ref(false);

// The pane's element id, which every control that opens it names.
export const tryItPaneId = 'try-it-pane';

// Counts the requests to open the pane, so that each one moves focus to the
// pane's heading, also when the pane is already open.
export const tryItRequests = ref(0);

export function openTryIt(): void {
  tryItDocked.value = true;
  tryItRequests.value += 1;
}
