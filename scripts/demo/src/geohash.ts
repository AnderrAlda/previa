const ALPHABET = '0123456789bcdefghjkmnpqrstuvwxyz';

// Standard base32 geohash at precision 6, the same cell `public.geohash6` gives a check-in.
export function geohash6(lat: number, lng: number): string {
  const lat_ = [-90, 90];
  const lng_ = [-180, 180];
  let hash = '';
  let ch = 0;
  for (let i = 0; i < 30; i++) {
    const [range, value] = i % 2 === 0 ? [lng_, lng] : [lat_, lat];
    const mid = (range[0]! + range[1]!) / 2;
    if (value >= mid) {
      ch = ch * 2 + 1;
      range[0] = mid;
    } else {
      ch *= 2;
      range[1] = mid;
    }
    if (i % 5 === 4) {
      hash += ALPHABET[ch];
      ch = 0;
    }
  }
  return hash;
}
