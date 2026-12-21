import { describe, expect, it } from 'vitest';
import { clipDefaults, clipsAt, fadeAt, projectEnd, rippleDelete, snap, splitClip, timecode, trimClip, type Project } from './timeline';

const proj = (): Project => ({
  w: 1920, h: 1080, fps: 30, bg: '#000',
  tracks: [{ kind: 'text', name: 'T' }, { kind: 'video', name: 'V1' }, { kind: 'audio', name: 'A1' }],
  media: [],
  clips: [clipDefaults({ id: 'a', track: 1, start: 0, dur: 5 }), clipDefaults({ id: 'b', track: 1, start: 5, dur: 3 }), clipDefaults({ id: 't', track: 0, start: 1, dur: 2 })],
});

describe('FilmCraft timeline', () => {
  it('finds clips at a time, lower tracks first', () => {
    const p = proj();
    expect(clipsAt(p, 1.5).map((c) => c.id)).toEqual(['a', 't']);
    expect(clipsAt(p, 5).map((c) => c.id)).toEqual(['b']);
    expect(projectEnd(p)).toBe(8);
  });

  it('splits keeping the source offset', () => {
    const [x, y] = splitClip({ ...proj().clips[0], in: 2 }, 3)!;
    expect([x.start, x.dur, x.in]).toEqual([0, 3, 2]);
    expect([y.start, y.dur, y.in]).toEqual([3, 2, 5]);
    expect(splitClip(proj().clips[0], 0)).toBeNull();
  });

  it('trims within the media', () => {
    const c = { ...proj().clips[0], in: 1 };
    expect(trimClip(c, 'end', 20, 8).dur).toBe(7);
    const s = trimClip(c, 'start', -3, 8);
    expect([s.start, s.in, s.dur]).toEqual([0, 1, 5]);
    const s2 = trimClip(c, 'start', 2, 8);
    expect([s2.start, s2.in, s2.dur]).toEqual([2, 3, 3]);
  });

  it('fades and snapping', () => {
    const c = { ...proj().clips[0], fadeIn: 1, fadeOut: 2 };
    expect(fadeAt(c, 0.5)).toBeCloseTo(0.5);
    expect(fadeAt(c, 2)).toBe(1);
    expect(fadeAt(c, 4)).toBeCloseTo(0.5);
    expect(snap(4.93, proj(), 2, 0.1)).toBe(5);
    expect(snap(4.5, proj(), 2, 0.1)).toBe(4.5);
  });

  it('ripple delete closes the gap on that track', () => {
    const clips = rippleDelete(proj(), 'a');
    expect(clips.find((c) => c.id === 'b')!.start).toBe(0);
    expect(clips.find((c) => c.id === 't')!.start).toBe(1);
  });

  it('timecode', () => {
    expect(timecode(62.5)).toBe('01:02.15');
  });
});
