const ical = require('node-ical');

let calendarCache = {
  url: '',
  fetchedAt: 0,
  data: null
};

let parsedMeetingsCache = {
  key: '',
  today: [],
  week: [],
  allUnique: []
};

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const TIME_FORMATTER = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * Normalise une chaîne pour la recherche insensible à la casse et aux accents
 */
function normalizeSearchText(str) {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Normalise un titre de réunion en tag Markdown propre ($Nom_Reunion)
 */
function slugifyTag(title) {
  if (!title) return '$Reunion';
  // Enlever les accents tout en préservant la casse
  const noAccents = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Remplacer les caractères non alphanumériques par des underscores
  const clean = noAccents
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `$${clean || 'Reunion'}`;
}

/**
 * Parse une liste de termes d'exclusion une seule fois par passe
 */
function parseExcludedTerms(excludedTermsStr) {
  if (!excludedTermsStr) return [];
  return excludedTermsStr
    .split(',')
    .map(t => t.trim().toUpperCase())
    .filter(Boolean);
}

/**
 * Vérifie si un titre correspond aux termes d'exclusion
 */
function isExcluded(summary, excludedTermsStrOrArray) {
  if (!summary || !excludedTermsStrOrArray) return false;
  const terms = Array.isArray(excludedTermsStrOrArray)
    ? excludedTermsStrOrArray
    : parseExcludedTerms(excludedTermsStrOrArray);
  if (terms.length === 0) return false;

  const upper = summary.toUpperCase();
  return terms.some(term => upper.includes(term));
}

/**
 * Récupère les données brutes iCal (avec cache)
 */
async function fetchCalendarData(url, forceRefresh = false) {
  if (!url || !url.trim().startsWith('http')) {
    return null;
  }

  const now = Date.now();
  if (!forceRefresh && calendarCache.data && calendarCache.url === url && (now - calendarCache.fetchedAt < CACHE_TTL_MS)) {
    return calendarCache.data;
  }

  try {
    const data = await ical.async.fromURL(url);
    calendarCache = {
      url,
      fetchedAt: now,
      data
    };
    parsedMeetingsCache.key = '';
    return data;
  } catch (err) {
    console.error('Erreur lors du téléchargement du calendrier iCal:', err);
    throw err;
  }
}

function extractAttendees(ev) {
  if (!ev || !ev.attendee) return [];
  const list = Array.isArray(ev.attendee) ? ev.attendee : [ev.attendee];
  return list
    .map((att) => {
      if (typeof att === 'string') return att.replace(/^mailto:/i, '').trim();
      const name = att.params && att.params.CN ? String(att.params.CN).trim() : '';
      const email = att.val ? String(att.val).replace(/^mailto:/i, '').trim() : '';
      if (name && email && name !== email) return `${name} <${email}>`;
      return name || email;
    })
    .filter(Boolean);
}

/**
 * Teste la connexion au calendrier et renvoie des métriques
 */
async function testCalendarUrl(url, excludedTerms = 'NOTO2A') {
  try {
    const data = await fetchCalendarData(url, true);
    if (!data) {
      return { success: false, error: 'URL invalide ou inaccessible.' };
    }

    const now = new Date();
    const todayDateStr = now.toDateString();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfWeek = new Date(startOfDay.getTime() + 7 * 86400000);
    const parsedTerms = parseExcludedTerms(excludedTerms);

    let totalEvents = 0;
    let excludedCount = 0;
    let todayCount = 0;
    let weekCount = 0;

    for (const k in data) {
      const ev = data[k];
      if (ev.type !== 'VEVENT' || !ev.summary) continue;
      totalEvents++;

      if (isExcluded(ev.summary, parsedTerms)) {
        excludedCount++;
        continue;
      }

      if (ev.rrule) {
        const dates = ev.rrule.between(startOfDay, endOfWeek, true);
        if (dates.length > 0) weekCount++;
        if (dates.some(d => d.toDateString() === todayDateStr)) {
          todayCount++;
        }
      } else if (ev.start >= startOfDay && ev.start <= endOfWeek) {
        weekCount++;
        if (ev.start.toDateString() === todayDateStr) {
          todayCount++;
        }
      }
    }

    return {
      success: true,
      totalEvents,
      excludedCount,
      todayCount,
      weekCount
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Impossible de récupérer le flux iCal.'
    };
  }
}

/**
 * Construit et met en cache les listes structurées (today, week, allUnique) à la minute près
 */
function getOrBuildParsedMeetings(data, url, excludedTerms, forceRefresh) {
  const now = new Date();
  const minuteSlot = Math.floor(now.getTime() / 60000);
  const cacheKey = `${url}|${excludedTerms}|${calendarCache.fetchedAt}|${minuteSlot}`;

  if (!forceRefresh && parsedMeetingsCache.key === cacheKey) {
    return parsedMeetingsCache;
  }

  const todayDateStr = now.toDateString();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfWeek = new Date(startOfDay.getTime() + 7 * 86400000);
  const parsedTerms = parseExcludedTerms(excludedTerms);

  const todayMap = new Map();
  const weekMap = new Map();
  const allUniqueMap = new Map();

  for (const k in data) {
    const ev = data[k];
    if (ev.type !== 'VEVENT' || !ev.summary) continue;
    if (isExcluded(ev.summary, parsedTerms)) continue;

    const summary = ev.summary.trim();
    const tag = slugifyTag(summary);
    const location = ev.location ? ev.location.trim() : '';
    const attendees = extractAttendees(ev);

    const normSum = normalizeSearchText(summary);
    const normSumCompact = normSum.replace(/[^a-z0-9]/g, '');
    const normTag = normalizeSearchText(tag).replace(/^\$/, '');
    const normTagCompact = normTag.replace(/[^a-z0-9]/g, '');

    if (!allUniqueMap.has(tag)) {
      allUniqueMap.set(tag, {
        title: summary,
        tag,
        location,
        start: ev.start || null,
        rrule: !!ev.rrule,
        normSum,
        normSumCompact,
        normTag,
        normTagCompact
      });
    }

    if (ev.rrule) {
      const occurrences = ev.rrule.between(startOfDay, endOfWeek, true);
      const durationMs = (ev.end && ev.start) ? (ev.end.getTime() - ev.start.getTime()) : 3600000;

      for (const occDate of occurrences) {
        const occEnd = new Date(occDate.getTime() + durationMs);
        const isToday = occDate.toDateString() === todayDateStr;
        const isCurrent = now >= occDate && now <= occEnd;

        const item = {
          title: summary,
          tag,
          start: occDate,
          end: occEnd,
          location,
          attendees,
          isToday,
          isCurrent,
          timeLabel: TIME_FORMATTER.format(occDate),
          dateLabel: DATE_FORMATTER.format(occDate),
          normSum,
          normSumCompact,
          normTag,
          normTagCompact
        };

        const key = `${tag}_${occDate.getTime()}`;
        if (isToday) {
          todayMap.set(key, item);
        } else {
          weekMap.set(key, item);
        }
      }
    } else if (ev.start >= startOfDay && ev.start <= endOfWeek) {
      const isToday = ev.start.toDateString() === todayDateStr;
      const isCurrent = Boolean(now >= ev.start && ev.end && now <= ev.end);

      const item = {
        title: summary,
        tag,
        start: ev.start,
        end: ev.end || new Date(ev.start.getTime() + 3600000),
        location,
        attendees,
        isToday,
        isCurrent,
        timeLabel: TIME_FORMATTER.format(ev.start),
        dateLabel: DATE_FORMATTER.format(ev.start),
        normSum,
        normSumCompact,
        normTag,
        normTagCompact
      };

      const key = `${tag}_${ev.start.getTime()}`;
      if (isToday) {
        todayMap.set(key, item);
      } else {
        weekMap.set(key, item);
      }
    }
  }

  const today = Array.from(todayMap.values()).sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    return a.start - b.start;
  });

  const week = Array.from(weekMap.values()).sort((a, b) => a.start - b.start);
  const allUnique = Array.from(allUniqueMap.values());

  parsedMeetingsCache = {
    key: cacheKey,
    today,
    week,
    allUnique
  };

  return parsedMeetingsCache;
}

/**
 * Récupère les réunions formatées pour le menu Nvoke
 * @param {Object} options
 * @param {string} options.url
 * @param {string} options.excludedTerms
 * @param {string} options.query - Requête de recherche (vide = réus aujourd'hui + semaine)
 * @param {boolean} options.forceRefresh
 */
async function getMeetings({ url, excludedTerms = 'NOTO2A', query = '', forceRefresh = false }) {
  if (!url) return { today: [], week: [], matches: [] };

  const data = await fetchCalendarData(url, forceRefresh);
  if (!data) return { today: [], week: [], matches: [] };

  const { today, week, allUnique } = getOrBuildParsedMeetings(data, url, excludedTerms, forceRefresh);

  const cleanQ = normalizeSearchText(query).replace(/^\$/, '').trim();
  const cleanQCompact = cleanQ.replace(/[^a-z0-9]/g, '');

  if (!cleanQ) {
    return { today, week, matches: [] };
  }

  function matchesPreNormalized(item) {
    return (
      item.normSum.includes(cleanQ) ||
      item.normTag.includes(cleanQ) ||
      (cleanQCompact.length > 0 && (item.normSumCompact.includes(cleanQCompact) || item.normTagCompact.includes(cleanQCompact)))
    );
  }

  const matches = [];
  const seenTags = new Set();

  // 1. Priorité aux correspondances d'aujourd'hui
  for (const m of today) {
    if (!seenTags.has(m.tag) && matchesPreNormalized(m)) {
      seenTags.add(m.tag);
      matches.push({
        type: 'meeting',
        tag: m.tag,
        title: m.title,
        badge: m.isCurrent ? 'En cours' : m.timeLabel,
        badgeClass: m.isCurrent ? 'now' : 'today'
      });
    }
  }

  // 2. Correspondances de la semaine
  for (const m of week) {
    if (!seenTags.has(m.tag) && matchesPreNormalized(m)) {
      seenTags.add(m.tag);
      matches.push({
        type: 'meeting',
        tag: m.tag,
        title: m.title,
        badge: m.dateLabel,
        badgeClass: 'week'
      });
    }
  }

  // 3. Autres réunions du calendrier
  for (const m of allUnique) {
    if (!seenTags.has(m.tag) && matchesPreNormalized(m)) {
      seenTags.add(m.tag);
      matches.push({
        type: 'meeting',
        tag: m.tag,
        title: m.title,
        badge: 'Calendrier',
        badgeClass: 'week'
      });
    }
  }

  return { today, week, matches };
}

async function getMeetingsInRange({ url, excludedTerms = '', from, to, query = '' }) {
  const data = await fetchCalendarData(url);
  if (!data) return [];

  const fromDate = from ? new Date(from) : new Date(Date.now() - 7 * 86400000);
  const toDate = to ? new Date(to) : new Date(Date.now() + 7 * 86400000);
  const parsedTerms = parseExcludedTerms(excludedTerms);
  const normQuery = normalizeSearchText(query);
  const results = [];

  for (const k in data) {
    const ev = data[k];
    if (ev.type !== 'VEVENT' || !ev.summary) continue;
    if (isExcluded(ev.summary, parsedTerms)) continue;

    const summary = ev.summary.trim();
    if (normQuery && !normalizeSearchText(summary).includes(normQuery)) continue;

    const tag = slugifyTag(summary);
    const location = ev.location ? ev.location.trim() : '';
    const attendees = extractAttendees(ev);

    if (ev.rrule) {
      const occs = ev.rrule.between(fromDate, toDate, true);
      const durationMs = (ev.end && ev.start) ? (ev.end.getTime() - ev.start.getTime()) : 3600000;
      for (const occDate of occs) {
        results.push({
          title: summary,
          tag,
          start: occDate,
          end: new Date(occDate.getTime() + durationMs),
          location,
          attendees,
          timeLabel: TIME_FORMATTER.format(occDate),
          dateLabel: DATE_FORMATTER.format(occDate)
        });
      }
    } else if (ev.start && ev.start >= fromDate && ev.start <= toDate) {
      results.push({
        title: summary,
        tag,
        start: ev.start,
        end: ev.end || new Date(ev.start.getTime() + 3600000),
        location,
        attendees,
        timeLabel: TIME_FORMATTER.format(ev.start),
        dateLabel: DATE_FORMATTER.format(ev.start)
      });
    }
  }

  results.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  return results;
}

module.exports = {
  slugifyTag,
  isExcluded,
  testCalendarUrl,
  getMeetings,
  getMeetingsInRange
};
