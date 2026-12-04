'use strict';
(function (root) {
  const cache = new Map();
  const preparedTexts = new WeakSet();
  const clean = value => String(value || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  function prepareText(value) {
    if(value && typeof value==='object' && preparedTexts.has(value))return value;
    const prepared=Object.freeze({text:clean(value)});preparedTexts.add(prepared);return prepared;
  }
  const sourceText = value => value && typeof value==='object' && preparedTexts.has(value) ? value.text : clean(value);
  function names(value) {
    const values = Array.isArray(value) ? value : [value?.name, ...(value?.similarNames || [])];
    return [...new Map(values.map(clean).filter(name => name.length >= 2)
      .map(name => [name.toLocaleLowerCase(), name])).values()].sort((a, b) => b.length - a.length);
  }
  function create(value) {
    const aliases = names(value), key = JSON.stringify(aliases);
    if (cache.has(key)) return cache.get(key);
    const literalChecks=[];
    const patterns = aliases.map(name => {
      const escaped = name.split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
      literalChecks.push(new RegExp(escaped,'iu'));
      return `(^|[^\\p{L}\\p{N}\\p{M}_])(${escaped})(?=$|[^\\p{L}\\p{N}\\p{M}_])`;
    });
    const presence = patterns.map(pattern => new RegExp(pattern, 'iu'));
    const counters = patterns.map(pattern => new RegExp(pattern, 'giu'));
    const matcher = {
      has(text) { const source = sourceText(text); return presence.some((expression,index) => literalChecks[index].test(source) && expression.test(source)); },
      count(text) {
        const source = sourceText(text), ranges = [];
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
        return ranges.length;
      }
    };
    if (cache.size >= 1000) cache.delete(cache.keys().next().value);
    cache.set(key, matcher);
    return matcher;
  }
  root.LmNamingMatcher = Object.freeze({ clean, prepareText, names, create, has: (entry, text) => create(entry).has(text), count: (entry, text) => create(entry).count(text) });
})(typeof window !== 'undefined' ? window : self);
