import { describe, expect, it } from 'vitest';
import {
  formatLocalTime,
  inWeekOrder,
  timeZoneChoices,
  weekDayNames,
  weekDays,
} from '../../src/api/schedules.ts';

describe('schedule days', () => {
  it('names the days of the week in week order, Monday first', () => {
    const names = weekDayNames('en-US');
    expect(names.map((one) => one.day)).toEqual([...weekDays]);
    expect(names.map((one) => one.name)).toEqual([
      new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(
        new Date(2024, 0, 1),
      ),
      ...[2, 3, 4, 5, 6, 7].map((date) =>
        new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(
          new Date(2024, 0, date),
        ),
      ),
    ]);
  });

  it('names the days in the locale', () => {
    const french = weekDayNames('fr').map((one) => one.name);
    expect(french[0]).toBe(
      new Intl.DateTimeFormat('fr', { weekday: 'long' }).format(
        new Date(2024, 0, 1),
      ),
    );
    expect(french).not.toEqual(weekDayNames('en-US').map((one) => one.name));
  });

  it('puts days in week order and drops anything else', () => {
    expect(inWeekOrder(['sun', 'fri', 'mon', 'holiday'])).toEqual([
      'mon',
      'fri',
      'sun',
    ]);
    expect(inWeekOrder([])).toEqual([]);
  });
});

describe('time zone choices', () => {
  it('offers the known zones with the extra zones and UTC, each once, sorted', () => {
    expect(
      timeZoneChoices(['Europe/Paris', 'America/Toronto'], () => [
        'America/Toronto',
        'Asia/Tokyo',
      ]),
    ).toEqual(['America/Toronto', 'Asia/Tokyo', 'Europe/Paris', 'UTC']);
  });

  it('still offers the extra zones when the webview lists none', () => {
    expect(timeZoneChoices(['Etc/GMT+5'], () => [])).toEqual([
      'Etc/GMT+5',
      'UTC',
    ]);
  });
});

describe('a schedule time', () => {
  it('shows HH:MM in the locale, with no time zone shift', () => {
    expect(formatLocalTime('en-US', '18:30')).toBe(
      new Intl.DateTimeFormat('en-US', {
        timeStyle: 'short',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(2024, 0, 1, 18, 30))),
    );
    expect(formatLocalTime('en-GB', '07:05')).toBe('07:05');
  });
});
