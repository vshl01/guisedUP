import {avatarColor, initials, timeAgo} from '../src/utils/format';

describe('timeAgo', () => {
  it('renders "just now" for very recent timestamps', () => {
    expect(timeAgo(new Date().toISOString())).toBe('just now');
  });

  it('renders minutes for a few minutes ago', () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(timeAgo(fiveMinAgo)).toBe('5m ago');
  });

  it('renders hours for several hours ago', () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    expect(timeAgo(threeHoursAgo)).toBe('3h ago');
  });

  it('returns empty string for invalid input', () => {
    expect(timeAgo('not-a-date')).toBe('');
  });
});

describe('initials', () => {
  it('uses first letters of two-word names', () => {
    expect(initials('Sam Okonkwo', 'sam')).toBe('SO');
  });

  it('falls back to username when name is empty', () => {
    expect(initials('', 'jordan')).toBe('JO');
  });
});

describe('avatarColor', () => {
  it('is deterministic for the same seed', () => {
    expect(avatarColor('alex')).toBe(avatarColor('alex'));
  });
});
