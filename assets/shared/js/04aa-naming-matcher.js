'use strict';
(function (root) {
  const cache = new Map();
  const preparedTexts = new WeakSet();
  const clean = value => String(value || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const normalized = value => clean(value).normalize('NFC');
  const identity = value => normalized(value).toLocaleLowerCase();
  function prepareText(value) {
    if(value && typeof value==='object' && preparedTexts.has(value))return value;
    const prepared=Object.freeze({text:normalized(value)});preparedTexts.add(prepared);return prepared;
  }
  const sourceText = value => value && typeof value==='object' && preparedTexts.has(value) ? value.text : normalized(value);
  function names(value, minimumLength = 2) {
    const values = Array.isArray(value) ? value : [value?.name, ...(value?.similarNames || [])];
    return [...new Map(values.map(normalized).filter(name => name.length >= minimumLength)
      .map(name => [identity(name), name])).values()].sort((a, b) => b.length - a.length);
  }
  function create(value, minimumLength = 2) {
    const aliases = names(value, minimumLength), key = JSON.stringify(aliases);
    if (cache.has(key)) return cache.get(key);
    const literalChecks=[];
    const patterns = aliases.map(name => {
      const escaped = name.split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
      literalChecks.push(new RegExp(escaped,'iu'));
      return `(^|[^\\p{L}\\p{N}\\p{M}_])(${escaped})(?=$|[^\\p{L}\\p{N}\\p{M}_])`;
    });
    const presence = patterns.map(pattern => new RegExp(pattern, 'iu'));
    const counters = patterns.map(pattern => new RegExp(pattern, 'giu'));
    function findRanges(source) {
        const ranges = [];
        for (let aliasIndex=0;aliasIndex<counters.length;aliasIndex++) {
          if(!literalChecks[aliasIndex].test(source))continue;
          const expression=counters[aliasIndex];
          // Matches of one expression cannot overlap each other. Compare only
          // with earlier aliases, avoiding quadratic work for frequent names.
          const previousLength=ranges.length;
          expression.lastIndex = 0;
          for (const match of source.matchAll(expression)) {
            const start = match.index + match[1].length, end = start + match[2].length;
            let overlaps=false;
            for(let index=0;index<previousLength;index++)if(start<ranges[index].end && end>ranges[index].start){overlaps=true;break;}
            if(!overlaps)ranges.push({ start, end });
          }
        }
        return ranges;
    }
    const matcher = {
      has(text) { const source = sourceText(text); return presence.some((expression,index) => literalChecks[index].test(source) && expression.test(source)); },
      count(text) { return findRanges(sourceText(text)).length; },
      ranges(text) {
        const raw = String(text ?? '');
        const source = raw.normalize('NFC');
        const ranges = findRanges(source).sort((left, right) => left.start - right.start);
        if (!ranges.length || raw === source) return ranges;
        // Preserve the original spelling when NFC changes the length of a grapheme.
        const matches = [];
        let normalizedStart = 0;
        let start;
        let index = 0;
        for (const { segment, index: rawStart } of new Intl.Segmenter().segment(raw)) {
          const normalizedEnd = normalizedStart + segment.normalize('NFC').length;
          const rawEnd = rawStart + segment.length;
          while (index < ranges.length && ranges[index].start < normalizedEnd) {
            const range = ranges[index];
            start ??= rawStart + (segment.length === normalizedEnd - normalizedStart
              ? range.start - normalizedStart : 0);
            if (range.end > normalizedEnd) break;
            const end = segment.length === normalizedEnd - normalizedStart
              ? rawStart + range.end - normalizedStart : rawEnd;
            matches.push({ start, end });
            index++;
            start = undefined;
          }
          if (index === ranges.length) break;
          normalizedStart = normalizedEnd;
        }
        return matches;
      }
    };
    if (cache.size >= 1000) cache.delete(cache.keys().next().value);
    cache.set(key, matcher);
    return matcher;
  }
  root.LmNamingMatcher = Object.freeze({ clean, identity, prepareText, names, create, has: (entry, text) => create(entry).has(text), count: (entry, text) => create(entry).count(text) });
})(typeof window !== 'undefined' ? window : self);
