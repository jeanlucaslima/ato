// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachHoverSpin, attachSpin, drawAt, icosahedron } from './icosahedron';

/** Shows and hides the stage, as scrolling would. */
let sight: (visible: boolean) => void;
const putImageData = vi.fn();
let stop: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  putImageData.mockClear();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
      sight = (isIntersecting) => cb([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData,
  } as never);
});
afterEach(() => {
  stop?.();
  stop = undefined;
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function logo(pixels = false) {
  const stage = icosahedron(72);
  if (pixels) stage.querySelector('canvas')!.style.setProperty('--ico-pixels', '44');
  document.body.append(stage);
  stage.setPointerCapture = () => {};
  const line = stage.querySelector('.ico-front line')!;
  const writes = vi.spyOn(line, 'setAttribute');
  /** Redraws of the SVG: each writes this line's x1 once. */
  const redraws = () => writes.mock.calls.filter(([name]) => name === 'x1').length;
  const frames = vi.spyOn(globalThis, 'requestAnimationFrame');
  return { stage, redraws, frames, x: () => line.getAttribute('x1') };
}
const pointer = (type: string, clientX: number) => Object.assign(new Event(type), { button: 0, pointerId: 1, clientX });

describe('the settings logo', () => {
  it('turns slowly in about 12 small steps a second, idle in between', () => {
    const { stage, redraws, frames, x } = logo();
    stop = attachSpin(stage, false);
    const before = x();
    vi.advanceTimersByTime(10_000);
    expect(redraws()).toBeGreaterThan(80);
    expect(redraws()).toBeLessThan(150);
    expect(frames.mock.calls.length).toBeLessThan(150);
    expect(x()).not.toBe(before);
  });

  it('keeps its speed: after 20 s it is where a turn of 3° a second puts it', () => {
    const { stage, x } = logo();
    stop = attachSpin(stage, false);
    vi.advanceTimersByTime(20_000);
    const turned = Number(x());
    stop();
    drawAt(stage, 18 + 60);
    expect(Math.abs(turned - Number(x()))).toBeLessThan(1);
  });

  it('follows a drag every frame, from the moment it starts', () => {
    const { stage, redraws } = logo();
    stop = attachSpin(stage, false);
    vi.advanceTimersByTime(1000);
    stage.dispatchEvent(pointer('pointerdown', 0));
    const before = redraws();
    vi.advanceTimersByTime(500);
    expect(redraws() - before).toBeGreaterThan(25);
  });

  it('as a sprite, paints once per 12° step and leaves the hidden SVG alone', () => {
    const { stage, redraws } = logo(true);
    stop = attachSpin(stage, false);
    vi.advanceTimersByTime(20_000);
    // 60° in 20 s: five steps, and the first picture.
    expect(putImageData.mock.calls.length).toBeGreaterThanOrEqual(5);
    expect(putImageData.mock.calls.length).toBeLessThanOrEqual(6);
    expect(redraws()).toBe(0);
  });

  it('stops off screen and turns again when it comes back', () => {
    const { stage, redraws, frames } = logo();
    stop = attachSpin(stage, false);
    vi.advanceTimersByTime(1000);
    sight(false);
    vi.advanceTimersByTime(200);
    const [drawn, asked] = [redraws(), frames.mock.calls.length];
    vi.advanceTimersByTime(10_000);
    expect(redraws()).toBe(drawn);
    expect(frames.mock.calls.length).toBe(asked);
    sight(true);
    vi.advanceTimersByTime(1000);
    expect(redraws()).toBeGreaterThan(drawn + 8);
  });

  it('with reduced motion draws and then idles, but still follows a theme change both ways', async () => {
    const { stage, redraws, frames } = logo();
    const canvas = stage.querySelector('canvas')!;
    stop = attachSpin(stage, true);
    vi.advanceTimersByTime(1000);
    const asked = frames.mock.calls.length;
    vi.advanceTimersByTime(10_000);
    expect(frames.mock.calls.length).toBe(asked);
    canvas.style.setProperty('--ico-pixels', '44');
    document.documentElement.dataset.theme = 'missing-link';
    await vi.advanceTimersByTimeAsync(10);
    expect(putImageData).toHaveBeenCalledTimes(1);
    const drawn = redraws();
    canvas.style.removeProperty('--ico-pixels');
    document.documentElement.dataset.theme = 'paper';
    await vi.advanceTimersByTimeAsync(10);
    expect(redraws()).toBe(drawn + 1);
  });

  it('drawAt draws any angle on demand', () => {
    const { stage, x } = logo();
    drawAt(stage, 0);
    const a = x();
    drawAt(stage, 40);
    expect(x()).not.toBe(a);
  });
});

describe('the popup logo', () => {
  it('turns every frame while the pointer is over it, and comes to rest after', () => {
    const { stage, frames } = logo();
    const draw = vi.fn();
    stop = attachHoverSpin(stage, draw, 100, false);
    vi.advanceTimersByTime(500);
    const resting = draw.mock.calls.length;
    stage.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(5000);
    expect(draw.mock.calls.length - resting).toBeGreaterThan(250);
    stage.dispatchEvent(new Event('pointerleave'));
    vi.advanceTimersByTime(8000);
    const asked = frames.mock.calls.length;
    vi.advanceTimersByTime(2000);
    expect(frames.mock.calls.length).toBe(asked);
  });
});
