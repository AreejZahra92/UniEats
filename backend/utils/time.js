// Pakistan (Asia/Karachi) is UTC+5 with no daylight saving, so a fixed offset is exact.
// All dates are stored in UTC; these helpers convert for slot logic and daily reports.
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

const toPkt = (d) => new Date(new Date(d).getTime() + PKT_OFFSET_MS); // read with getUTC*()

const pktMidnightUtc = (d = new Date()) => {
  const p = toPkt(d);
  return new Date(Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate()) - PKT_OFFSET_MS);
};

const pktDayOfWeek = (d = new Date()) => toPkt(d).getUTCDay(); // 0 = Sunday

const parseHHMM = (s) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

const formatTime = (d) => {
  const p = toPkt(d);
  let h = p.getUTCHours();
  const m = String(p.getUTCMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
};

const formatMinutes = (mins) => formatTime(new Date(Date.UTC(2000, 0, 1) + mins * 60000 - PKT_OFFSET_MS));

const dateStamp = (d = new Date()) => {
  const p = toPkt(d);
  const yy = String(p.getUTCFullYear()).slice(2);
  const mm = String(p.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(p.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
};

module.exports = { PKT_OFFSET_MS, toPkt, pktMidnightUtc, pktDayOfWeek, parseHHMM, formatTime, formatMinutes, dateStamp };
