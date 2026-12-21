/* global document -- the browser's DOM; src/ configures no browser globals */
// The sticky bar at the top of a screen (D383) grows when a trail appears in it,
// and its observer reports that only after the next layout. A screen that is
// about to scroll to a heading measures it first, so the heading stops below it.
let measure: () => void = () => {};

export function setTrailBarMeasure(run: () => void): void {
  measure = run;
}

export function measureTrailBar(): void {
  measure();
}

// Shows a screen from its top. The window scrolls, or the screen by itself when
// the Try it steps are below it.
export function scrollToTop(): void {
  measure();
  document.documentElement.scrollTop = 0;
  const main = document.querySelector('main');
  if (main !== null) main.scrollTop = 0;
}
