// Awards use the same successful lesson records as the workbook, including older saves.
const stageTitles = ['Picture reader', 'Missing piece', 'Formula builder', 'Memory keeper'];
const stageSkills = [
  'You matched each part to its meaning.',
  'You found the missing part of the formula.',
  'You placed every part in order.',
  'You explained the picture and wrote the formula from memory.'
];
const rewardArt = {
  height:'<path d="M13 57 40 16 68 57 39 67Z M40 16 39 67"/><path class="mark" d="M40 17v39m0-7 6 2v7"/>',
  pyr:'<path d="m12 58 27-44 29 43-28 10Z M39 14l1 53"/><path class="mark" d="m19 48 21 7 20-8m-33-11 13 4 13-5"/>',
  pnet:'<path d="M27 29h26v23H27z M27 29l13-18 13 18m0 0 18 12-18 11m0 0L40 70 27 52m0 0L9 41l18-12"/><path class="mark" d="M32 35h16v11H32z"/>',
  tri:'<path d="M12 60 39 12l29 48q-27 13-56 0Z"/><path class="mark" d="M39 13v47h28m-28-8h8v8"/>',
  cv:'<path d="M12 56 40 13l28 43q-27 18-56 0Z"/><ellipse class="mark" cx="40" cy="56" rx="28" ry="7"/>',
  curved:'<path d="m31 17-18 37q25 16 44-7Z"/><path class="mark" d="M13 54q25 16 44-7"/><ellipse cx="62" cy="61" rx="9" ry="5"/>',
  ct:'<path d="M10 47 31 13l20 34q-21 13-41 0Z"/><ellipse class="mark" cx="54" cy="60" rx="16" ry="6"/>',
  sv:'<path d="M17 22v37c0 12 46 12 46 0V22"/><ellipse cx="40" cy="22" rx="23" ry="7"/><circle class="mark" cx="40" cy="41" r="20"/>',
  sa:'<circle cx="38" cy="40" r="25"/><path d="M14 40q25 14 49 0"/><path class="mark" d="M47 14q33 19 10 50"/>',
  hemi:'<path d="M12 50a28 28 0 0 1 56 0"/><ellipse class="mark" cx="40" cy="50" rx="28" ry="8"/>',
  ar:'<path d="M19 17h44v44H19z M34 17v44m14-44v44M19 32h44M19 47h44"/><path class="mark" d="M19 17h15v15H19z"/>',
  vr:'<path d="m13 29 28-13 27 13v27L41 69 13 56Z M13 29l28 13 27-13M41 42v27"/><path class="mark" d="m27 23 28 13v27M13 43l28 13 27-13"/>',
  fv:'<path d="M12 57 40 12l28 45-28 10Z M40 12v55"/><path class="mark" d="m27 33 13 5 13-5"/>',
  fc:'<path d="M24 29 12 56q25 18 56 0L56 29"/><ellipse class="mark" cx="40" cy="29" rx="16" ry="5"/>',
  ft:'<path d="m24 31 16-6 16 6 13 26-29 10-29-10Z M24 31l16 6 16-6m-16 6v30"/><path class="mark" d="m24 31 16-6 16 6-16 6Z"/>'
};
const stageAwards = routes.flatMap(r => stageTitles.map((title, index) => {
  const level = index + 1;
  const kind = level === 4 ? 'memory' : 'build';
  const steps = lessons[r.sec].filter(s => s.r === r.id && s.level === level && s.kind === kind);
  return {id:r.id+'-'+level, r, level, title, keys:steps.map(s=>s.key), finish:steps.at(-1).key};
}));
function collectedAwards() {
  const successes = new Set(p.events.filter(e=>e.ok).map(e=>e.key));
  return stageAwards.filter(a=>a.keys.every(key=>successes.has(key)));
}
function rewardStamp(a) {
  const badge = a.level === 4;
  const frame = badge
    ? '<path fill="#346e59" d="m23 50-6 26 13-7 8 8 5-26Zm15 1 6 26 7-8 13 6-8-25Z"/><path class="seal" d="m40 3 9 4 10 1 6 8 8 6 1 11 3 8-4 9-1 10-8 5-6 7-10 1-8 3-9-4-10-1-6-8-8-6-1-10-3-9 4-8 1-10 8-6 6-8 10-1Z"/><circle cx="40" cy="40" r="26" fill="none" stroke="#aa8440"/>'
    : '<rect class="seal" x="8" y="3" width="64" height="74" rx="8"/><rect x="12" y="7" width="56" height="66" rx="5" stroke="currentColor" stroke-dasharray="2 3" fill="none" opacity=".5"/>';
  return '<svg aria-hidden="true" viewBox="0 0 80 80" class="reward-stamp level-'+a.level+'">'+frame+'<g transform="translate(8 8) scale(.8)" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">'+rewardArt[a.r.id]+'</g></svg>';
}
function rewardTile(a, compact=false) {
  const type = a.level === 4 ? 'badge' : 'card';
  return '<article class="reward-tile" data-award="'+a.id+'">'+rewardStamp(a)+'<div><small>'+(compact?'New ':'')+'L'+a.level+' '+type+'</small><h3>'+esc(a.title)+'</h3><p>'+esc(a.r.name)+'</p>'+(compact?'<p>'+stageSkills[a.level-1]+'</p>':'')+'</div></article>';
}
function rewardShelf() {
  const earned = collectedAwards();
  if(!earned.length) return '<section class="panel"><h2>My collection</h2><p>Finish L1 in a Formula Builder to collect your first geometry card. Hints and retries count.</p></section>';
  return '<section class="panel"><h2>My collection</h2><p class="fine">Each Formula Builder has three geometry cards and a Memory keeper badge. Hints and retries count.</p>'+
    inSectionsWithAwards(earned)+'</section>';
}
function inSectionsWithAwards(earned) {
  return sections.map((name,s)=>{
    const group=earned.filter(a=>a.r.sec===s);
    if(!group.length)return '';
    return '<details class="award-section" '+(s===p.sec?'open':'')+'><summary>'+esc(name)+' · '+group.length+' collected</summary><div class="award-grid">'+group.map(a=>rewardTile(a)).join('')+'</div></details>';
  }).join('');
}
function newReward(s) {
  if(!['build','memory'].includes(s.kind))return '';
  const award=stageAwards.find(a=>a.finish===s.key);
  if(!award||p.events.some(e=>e.ok&&e.key===s.key))return '';
  const previous=new Set(p.events.filter(e=>e.ok).map(e=>e.key));
  return award.keys.every(key=>key===s.key||previous.has(key))?award.id:'';
}
