import { useEffect, useRef } from 'react';

const paths: Record<string, string> = {
  relay: 'M3 13h4l3-7 4 12 3-7h4',
  overview: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  services: 'M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  database: 'M20 5.5c0 2-3.6 3.5-8 3.5s-8-1.5-8-3.5S7.6 2 12 2s8 1.5 8 3.5z M4 5.5v13c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5v-13 M4 12c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M8 3v4 M16 3v4 M3 10h18',
  chevronRight: 'm9 6 6 6-6 6',
  chevronDown: 'm6 9 6 6 6-6',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z M15.1 15.1 20 20',
  alert: 'm10.4 4.8-7.8 13.5a1.8 1.8 0 0 0 1.6 2.7h15.6a1.8 1.8 0 0 0 1.6-2.7L13.6 4.8a1.8 1.8 0 0 0-3.2 0z M12 9v4 M12 17h.01',
  arrowRight: 'M4 12h15 M13 6l6 6-6 6',
  activity: 'M2 12h4l3-7 5 14 3-7h5',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 8v5 M12 16h.01',
  sort: 'm8 9 4-4 4 4 M8 15l4 4 4-4',
  arrowUp: 'M12 20V4 M6 10l6-6 6 6',
  arrowDown: 'M12 4v16 M6 14l6 6 6-6',
  close: 'm6 6 12 12 M18 6 6 18',
  check: 'm5 12 4 4L19 6',
  box: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3z M4 7.5l8 4.5 8-4.5 M12 12v9',
  card: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 10h18 M7 15h4',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z M12 14v2',
  cart: 'M3 4h2l2.3 11h11L21 7H6 M9 20h.01 M17 20h.01',
  bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  report: 'M5 20V4h14v16z M8 15v2 M12 11v6 M16 8v9',
  storage: 'M4 13h16v6H4z M4 13l2-7h12l2 7 M7 16h.01',
};

const masks = new Map<string, string>();

function setIcon(element: HTMLElement, name: string) {
  let mask = masks.get(name);
  if (!mask) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 72;
    const context = canvas.getContext('2d')!;
    context.scale(3, 3);
    context.lineWidth = name === 'relay' ? 2.5 : 1.8;
    context.lineCap = context.lineJoin = 'round';
    context.stroke(new Path2D(paths[name] ?? paths.box));
    mask = `url(${canvas.toDataURL()})`;
    masks.set(name, mask);
  }
  element.style.setProperty('--icon-mask', mask);
  element.setAttribute('aria-hidden', 'true');
}

export function Icon({ name, className }: { name: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current) setIcon(ref.current, name);
  }, [name]);
  return <span ref={ref} className={className} data-icon={name} aria-hidden="true" />;
}
