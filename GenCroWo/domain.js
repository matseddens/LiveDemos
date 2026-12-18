(function (root) {
  'use strict';
  function clean(v) {
    return String(v == null ? '' : v).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[\u2010-\u2015\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function answer(v) { return clean(v).toUpperCase(); }
  function issue(list, code, line, a) { var x = {code: code, line: line}; if (a) x.answer = a; list.push(x); }
  function records(text, delim) {
    var out = [], row = [], field = '', quoted = false, start = 1, line = 1;
    for (var i=0; i<text.length; i++) { var c=text[i];
      if (c === '"') { if (quoted && text[i+1] === '"') { field += '"'; i++; } else quoted = !quoted; }
      else if (c === delim && !quoted) { row.push(field); field=''; }
      else if ((c === '\n' || c === '\r') && !quoted) { if (c==='\r' && text[i+1]==='\n') i++; row.push(field); out.push({fields:row,line:start}); row=[]; field=''; start=line+1; line++; }
      else { field += c; if (c==='\n') line++; }
    }
    if (quoted) return {rows:out,error:{line:start}};
    if (field || row.length) { row.push(field); out.push({fields:row,line:start}); }
    return {rows:out};
  }
  function parseBank(text, filename) {
    text = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var issues=[], entries=[], ext=(filename||'').toLowerCase(), sample=text.split(/\r?\n/).find(function(x){return x.trim();})||'';
    var delim = ext.endsWith('.tsv') ? '\t' : (sample.indexOf(';')>=0?';':(sample.indexOf('\t')>=0?'\t':','));
    var parsed=records(text,delim); if(parsed.error) issue(issues,'E-CSV-UNTERMINATED-QUOTE',parsed.error.line);
    var rows=parsed.rows, header=false, seen={};
    if(rows.length){ var h=rows[0].fields.map(function(x){return clean(x).toLowerCase();}); header=(h[0]==='answer'||h[0]==='respuesta'||h[0]==='word'||h[0]==='clue'||h[0]==='pista'); if(header) rows.shift(); }
    rows.forEach(function(r){ var line=r.line, raw=r.fields, a=answer(raw[0]), clue=clean(raw.slice(1).join(delim));
      if(!a && raw.every(function(x){return !clean(x);})) return;
      if(!a) { issue(issues,'E-MISSING-ANSWER',line); return; }
      if(raw.length>2) issue(issues,'E-EXTRA-COLUMNS',line,a);
      if(!/^[A-ZÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÇ ]+$/.test(a)) issue(issues,'E-INVALID-ANSWER',line,a);
      if(seen[a]) issue(issues,'E-DUPLICATE',line,a); else seen[a]=true;
      entries.push({answer:a,clue:clue,source:line});
    });
    return {entries:entries,issues:issues};
  }
  function validColor(x) { return typeof x==='string' && /^(#[0-9a-f]{3,8}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)|[a-z]{1,24})$/i.test(x); }
  function validateProject(value) {
    if (!value || value.version!==1 || !Number.isInteger(value.width)||!Number.isInteger(value.height)||value.width<3||value.width>50||value.height<3||value.height>50) return false;
    if (!Array.isArray(value.cells)||value.cells.length!==value.height||value.cells.some(function(r){return !Array.isArray(r)||r.length!==value.width||r.some(function(c){return c!==null&&c!==''&&!(typeof c==='string'&&/^[A-ZÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÇ]$/.test(c));});})) return false;
    if (!Array.isArray(value.bank)||value.bank.some(function(e){return !e||typeof e.answer!=='string'||typeof e.clue!=='string'||!Number.isInteger(e.source)||!e.answer||!/^[A-ZÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÇ ]+$/.test(e.answer);} )) return false;
    if (!value.clues || typeof value.clues!=='object' || Array.isArray(value.clues)) return false;
    var p=JSON.parse(JSON.stringify(value)); p.title=clean(p.title||'Crossword'); p.mode=p.mode==='classic'?'classic':'free'; p.seed=clean(p.seed||'LUNA-2025');
    if (p.preferences && p.preferences.style) { var s=p.preferences.style; if (s.cell!==undefined && (!Number.isInteger(s.cell)||s.cell<12||s.cell>200)) return false; ['blocked','text','background','border'].forEach(function(k){if(s[k]!==undefined&&!validColor(s[k])) delete s[k];}); if(s.borderWidth!==undefined&&(!Number.isInteger(s.borderWidth)||s.borderWidth<0||s.borderWidth>20)) return false; if(s.fontSize!==undefined&&(!Number.isInteger(s.fontSize)||s.fontSize<6||s.fontSize>200)) return false; if(s.fontFamily!==undefined&& (typeof s.fontFamily!=='string'||!/^[A-Za-z0-9 ,_-]{1,80}$/.test(s.fontFamily))) delete s.fontFamily; }
    return p;
  }
  root.CrosswordDomain={parseBank:parseBank,validateProject:validateProject,normalize:clean};
})(typeof window!=='undefined'?window:globalThis);
