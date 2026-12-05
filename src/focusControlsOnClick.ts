/* global document, Event, HTMLInputElement, HTMLLabelElement, Element -- DOM types; src/ configures no browser globals */

// WebKit on macOS does not move the keyboard focus to a checkbox or radio
// button when it is clicked (or to the one its label names), so F1 on a
// control the user just clicked reached nothing (D328). This gives the control
// the focus after the click, as Chromium and WebKit on other systems do.
// Returns the function that removes the listener.
export function focusControlsOnClick(): () => void {
  function onClick(event: Event): void {
    if (!(event.target instanceof Element)) return;
    const label = event.target.closest('label');
    const target: unknown =
      label instanceof HTMLLabelElement ? label.control : event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type !== 'checkbox' && target.type !== 'radio') return;
    if (target.disabled || document.activeElement === target) return;
    target.focus();
  }
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
