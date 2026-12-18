const assert = require('node:assert/strict');
const { classify, groupTabs, eligible } = require('./tidy-tabs.uc.js');
const cases = [
 ['https://store.steampowered.com', 'Welcome to Steam', 'Gaming'],
 ['https://google.com/search?q=videogames', '', 'Gaming'],
 ['https://youtube.com', 'YouTube', 'Media'],
 ['https://google.com/search?q=search+design', '', 'Design'],
 ['https://example.com', 'Що таке UX: принципи', 'Design'],
 ['https://example.com', 'Design Resources', 'Design'],
 ['https://wikipedia.org', 'Wikipedia', 'Reference'],
 ['https://pinterest.com', '', 'Design'],
 ['https://youtube.com/watch?v=a', 'Meet Act II of Arc Browser', 'Browsers'],
 ['https://example.com', 'Watch together using SharePlay', 'Apple'],
 ['https://notapple.com', '', 'Other'],
 ['https://example.com', 'Liquid guide', 'Other'],
 ['about:blank', '', 'Other'],
 ['bad url', '', 'Other']
];
for (const [url, title, expected] of cases) assert.equal(classify({url,title}), expected);
const strip = {};
const tab = {localName:'tab', parentElement:strip, hasAttribute:()=>false};
assert.equal(eligible(tab,strip),true);
for (const flag of ['pinned','closing','group']) assert.equal(eligible({...tab,[flag]:true},strip),false);
assert.equal(eligible(tab,{}),false);
for (const attr of ['pinned','zen-essential','zen-empty-tab','zen-glance-tab']) assert.equal(eligible({...tab,hasAttribute:a=>a===attr},strip),false);


assert.equal(classify({url:'https://minecraft.net',title:'Добро пожаловать на официальный сайт'}),'Gaming');
assert.equal(classify({url:'https://uk.wikipedia.org',title:'Інтерфейс користувача'}),'Design');
assert.equal(classify({url:'https://ru.wikipedia.org',title:'Интерфейс пользователя'}),'Design');
const sample = [
 {url:'https://store.steampowered.com'}, {url:'https://minecraft.net'},
 {url:'https://figma.com'}, {url:'https://wikipedia.org',title:'Интерфейс пользователя'},
 {url:'https://youtube.com'}, {url:'https://chatgpt.com'}, {url:'https://accounts.google.com'}
];
const plan = groupTabs(sample, t=>t);
assert.equal(plan.groups.get('Gaming').length,2);
assert.equal(plan.groups.get('Design').length,2);
assert.equal(plan.groups.get('Other').length,3);
assert.equal(plan.groups.size,3);
assert.equal(plan.loose.length,0);
const solo = groupTabs([{url:'https://youtube.com'}],t=>t);
assert.equal(solo.groups.size,0);
assert.equal(solo.loose.length,1);
const withLone = groupTabs(sample.slice(0,5),t=>t);
assert.equal(withLone.groups.size,2);
assert.equal(withLone.loose.length,1);
assert.deepEqual(withLone.loose,[sample[4]]);
const seen = [...plan.groups.values()].flat().concat(plan.loose);
assert.equal(new Set(seen).size,sample.length);
assert.equal(seen.length,sample.length);
assert.deepEqual(plan.groups.get('Other'),sample.slice(4));
console.log('39 assertions passed');
const unknown = [{url:'https://example.org/a'}, {url:'https://example.org/b'}];
assert.deepEqual([...groupTabs(unknown,x=>x).groups.keys()],['Other']);
assert.equal(classify({url:'https://google.com/search?q=space+x'}),'Space');

for (const [url,title,topic] of [
 ['https://github.com/zen-browser/desktop/releases','Release Twilight build','Browsers'],
 ['https://diabrowser.com','Dia','Browsers'], ['https://arc.net','A farewell to Arc','Browsers'],
 ['https://instagram.com','','Social Media'], ['https://suspilne.media','','News'],
 ['https://github.com/example/repo','','Programming']
]) assert.equal(classify({url,title}),topic);

const {extendSites} = require('./tidy-tabs.uc.js');
const twitter = {id:'twitter',domains:['x.com','twitter.com'],keywords:['tw'],searchUrl:'https://x.com/search?q={searchTerms}'};
const service = {
  getById:id=>id==='twitter'?twitter:null,
  match:word=>word==='gh'?'github':null
};
const original = {...service};
const first = extendSites(service), second = extendSites(service);
first.release();
assert.equal(service.match('gh','github.com'),'github');
assert.equal(service.match('x','x'),twitter);
assert.equal(service.match('@gen','@gen'),null);
assert.equal(service.match('test@genius.com','test@genius.com'),null);
const names = ['chatgpt','perplexity','claude','genius','pinterest','youtube','spotify','linkedin','x','reddit','behance'];
const aliases = 'gpt pplx cl gen pin yt sp li x rd be'.split(' ');
for (const [i,name] of names.entries()) {
  const site = service.match(name,name);
  assert.ok(site?.searchUrl.includes('{searchTerms}'),name);
  assert.equal(service.match(aliases[i].toUpperCase(),''),site);
  assert.equal(service.getById(site.id),site);
  assert.equal(service.match('','https://www.'+site.domains[0]+'/'),site);
}
second.release();
assert.deepEqual(service,original);
console.log('Site search and multi-window cleanup passed');

// Verify the footer action separately from Zen's result rendering.
{
  const script = require('node:fs').readFileSync(__dirname+'/tidy-tabs.uc.js','utf8');
  const code = script.slice(script.indexOf('  function installFloatSearch()'),script.indexOf('  if (typeof module'));
  function node(tag,cls,textContent) {
    return Object.assign(new EventTarget(),{cls,textContent,children:[],
      append(...els){ this.children.push(...els); },setAttribute(){},removeAttribute(){},
      toggleAttribute(){},hasAttribute(){return true},remove(){},style:{setProperty(){}}});
  }
  const bar = node(), abort = new AbortController();
  bar.inputField = node();
  bar.inputField.value = '';
  let calls = 0;
  bar.handleCommand = ()=>calls++;
  const chrome = {importESModule:()=>({ZenSiteSearch:service})};
  class Observer { observe(){} disconnect(){} }
  new Function('window','abort','node','ChromeUtils','extendSites','MutationObserver',
    code+';installFloatSearch()')({gURLBar:bar},abort,node,chrome,extendSites,Observer);
  const go = bar.children.find(el=>el.cls==='ztt-search-footer').children.at(-1);
  assert.equal(go.disabled,true);
  for(const mode of [null,{zenSiteSearch:'behance'}]) {
    bar.searchMode = mode;
    bar.inputField.value = '  ';
    bar.dispatchEvent(new Event('searchmodechanged'));
    assert.equal(go.disabled,true);
    go.dispatchEvent(new Event('click'));
    bar.inputField.value = 'search';
    bar.inputField.dispatchEvent(new Event('input'));
    assert.equal(go.disabled,false);
    assert.equal(go.textContent,'Go');
    go.dispatchEvent(new Event('click'));
  }
  assert.equal(calls,2);
  abort.abort();
  console.log('Go action passed');
}
