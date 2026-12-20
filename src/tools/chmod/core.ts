/** 12 permission bits: [setuid, setgid, sticky, ur, uw, ux, gr, gw, gx, or, ow, ox] packed as a number. */
export type Mode = number;

export function fromOctal(s: string): Mode | null {
  const t = s.trim().replace(/^0o/, '');
  if (!/^[0-7]{3,4}$/.test(t)) return null;
  return parseInt(t, 8);
}

export const toOctal = (m: Mode, withSpecial = false) => {
  const o = m.toString(8).padStart(4, '0');
  return withSpecial || m >= 0o1000 ? o : o.slice(1);
};

export function toSymbolic(m: Mode): string {
  const tri = (shift: number, special: boolean, specialChar: string) => {
    const r = m & (4 << shift) ? 'r' : '-';
    const w = m & (2 << shift) ? 'w' : '-';
    const x = m & (1 << shift);
    const xc = special ? (x ? specialChar : specialChar.toUpperCase()) : x ? 'x' : '-';
    return r + w + xc;
  };
  return tri(6, !!(m & 0o4000), 's') + tri(3, !!(m & 0o2000), 's') + tri(0, !!(m & 0o1000), 't');
}

export function fromSymbolic(s: string): Mode | null {
  // `ls -l` output starts with a file-type character ("-rw-r--r--"); drop it
  const raw = s.trim();
  const t = raw.length === 10 ? raw.slice(1) : raw;
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t)) return null;
  let m = 0;
  [...t].forEach((c, i) => {
    const bit = 8 - i;
    if (c === 'r' || c === 'w' || c === 'x' || c === 's' || c === 't') m |= 1 << bit;
  });
  if (/[sS]/.test(t[2])) m |= 0o4000;
  if (/[sS]/.test(t[5])) m |= 0o2000;
  if (/[tT]/.test(t[8])) m |= 0o1000;
  // capital S/T mean the special bit without execute
  if (t[2] === 'S') m &= ~0o100;
  if (t[5] === 'S') m &= ~0o010;
  if (t[8] === 'T') m &= ~0o001;
  return m;
}

/** chmod's u=rwx,g=rx,o=rx form. */
export function toUgo(m: Mode): string {
  const part = (shift: number, who: string) => {
    const p = `${m & (4 << shift) ? 'r' : ''}${m & (2 << shift) ? 'w' : ''}${m & (1 << shift) ? 'x' : ''}`;
    return `${who}=${p}`;
  };
  return [part(6, 'u'), part(3, 'g'), part(0, 'o')].join(',');
}

/** Effective mode for new files/dirs under a umask. */
export const applyUmask = (umask: Mode, dir: boolean) => (dir ? 0o777 : 0o666) & ~umask;
