/* global document, MouseEvent -- DOM types; tests/unit configures no browser globals */
import { afterEach, describe, expect, it } from 'vitest';
import { focusControlsOnClick } from '../../src/focusControlsOnClick.ts';

// WebKit on macOS leaves the focus where it was when a checkbox is clicked,
// so these dispatch the click without the browser's own focus change.
function click(element: Element): void {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

describe('focusControlsOnClick', () => {
  let stop: () => void = () => {};
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
  });

  function setUp(html: string): void {
    document.body.innerHTML = html;
    stop = focusControlsOnClick();
  }

  it('focuses a checkbox that was clicked', () => {
    setUp('<input id="a" type="checkbox" />');
    click(document.getElementById('a')!);
    expect(document.activeElement).toBe(document.getElementById('a'));
  });

  it('focuses the radio button a clicked label names', () => {
    setUp('<input id="r" type="radio" /><label for="r"><b>Pick</b></label>');
    click(document.querySelector('b')!);
    expect(document.activeElement).toBe(document.getElementById('r'));
  });

  it('leaves other elements alone', () => {
    setUp('<input id="t" type="text" /><button id="b">Go</button>');
    document.getElementById('t')!.focus();
    click(document.getElementById('b')!);
    expect(document.activeElement).toBe(document.getElementById('t'));
  });

  it('does not focus a disabled checkbox', () => {
    setUp('<input id="d" type="checkbox" disabled />');
    click(document.getElementById('d')!);
    expect(document.activeElement).toBe(document.body);
  });

  it('stops listening when removed', () => {
    setUp('<input id="a" type="checkbox" />');
    stop();
    click(document.getElementById('a')!);
    expect(document.activeElement).toBe(document.body);
  });
});
