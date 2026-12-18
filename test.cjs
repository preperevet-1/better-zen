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

const { matchBangs, bangURL } = require('./tidy-tabs.uc.js');
assert.deepEqual(matchBangs('@').map(([key]) => key), ['chatgpt','perplexity','claude','genius','pinterest','youtube','spotify','linkedin','x','reddit']);
assert.equal(matchBangs('@google').length, 0);
assert.equal(matchBangs('mail@genius').length, 0);
assert.equal(matchBangs('@GENIUS song')[0][0], 'genius');
assert.equal(matchBangs('@p').length, 2);
for (const service of matchBangs('@')) {
  const url = new URL(bangURL(service,'  пісня & C++ #1  '));
  const param = {youtube:'search_query',linkedin:'keywords'}[service[0]] || 'q';
  const query = service[0] === 'spotify' ? decodeURIComponent(url.pathname.slice('/search/'.length)) : url.searchParams.get(param);
  assert.equal(query, 'пісня & C++ #1');
}
console.log('Bang tests passed');
for (const [alias,key,caption] of [
  ['gpt','chatgpt','Ask ChatGPT'], ['pplx','perplexity','Ask Perplexity'],
  ['cl','claude','Ask Claude'], ['gen','genius','Genius'],
  ['pin','pinterest','Pinterest'], ['yt','youtube','YouTube'],
  ['sp','spotify','Spotify'], ['li','linkedin','LinkedIn'],
  ['x','x','X'], ['rd','reddit','Reddit']
]) {
  const full = matchBangs('@'+key+' query');
  assert.equal(full.length,1);
  assert.equal(full[0][5],caption);
  assert.deepEqual(matchBangs('@'+alias),full);
  assert.deepEqual(matchBangs('@'+alias.toUpperCase()+' запит'),full);
}
console.log('Shortcut and caption tests passed');

const {findBangTab} = require('./tidy-tabs.uc.js');
function fakePin(spec,essential=false) {
  return { pinned:!essential, linkedBrowser:{currentURI:{spec}},
    hasAttribute:key=>essential && key==='zen-essential', getAttribute:()=>null };
}
for (const service of matchBangs('@')) {
  const url = bangURL(service,'test');
  const pin = fakePin(new URL(url).origin+'/old');
  const essential = fakePin(url,true);
  assert.equal(findBangTab([pin],url),pin);
  assert.equal(findBangTab([pin,essential],url),essential);
  assert.equal(findBangTab([pin,essential],url,pin),pin);
  assert.equal(findBangTab([{...pin,pinned:false},{...essential,closing:true}],url),null);
  assert.equal(findBangTab([fakePin('https://'+new URL(url).hostname+'.example.org')],url),null);
  pin._zenPinnedInitialState = {entry:{url}};
  pin.linkedBrowser.currentURI.spec = 'about:blank';
  assert.equal(findBangTab([pin],url),pin);
}
console.log('Pinned and Essential routing tests passed');
const perplexityURL = 'https://www.perplexity.ai/search?q=research';
const restoredPin = fakePin('https://perplexity.ai/');
restoredPin.pinned = false;
restoredPin.hasAttribute = key => key === 'pinned';
assert.equal(findBangTab([restoredPin],perplexityURL),restoredPin);
const pendingPin = fakePin('about:blank');
pendingPin.linkedBrowser.browsingContext = {currentURI:{spec:'https://perplexity.ai/'}};
assert.equal(findBangTab([pendingPin],perplexityURL),pendingPin);

// Simulate Zen's deferred new-tab dismissal with a sidebar-only pin.
const script = require('node:fs').readFileSync(__dirname+'/tidy-tabs.uc.js','utf8');
const submit = script.slice(script.indexOf('  function submitBang('),script.indexOf('  function installBangs('));
const calls = [];
const mockBrowser = {tabs:[],selectedTab:{}};
const bar = {
  value:'research',hasAttribute:key=>key==='zen-newtab',
  _zenHandleUrlbarClose(switched,picked) {
    assert.equal(this.value,'');
    assert.ok(switched && picked);
    calls.push('close');
  }
};
restoredPin.isConnected = true;
restoredPin.linkedBrowser.loadURI = uri=>calls.push(uri);
restoredPin.linkedBrowser.focus = ()=>calls.push('focus');
require('node:vm').runInNewContext(submit+';submitBang(bar,url)',{
  bar,url:perplexityURL,gBrowser:mockBrowser,findBangTab,destroyed:false,
  document:{querySelectorAll:()=>[restoredPin]},
  window:{setTimeout:fn=>fn(),openTrustedLinkIn:()=>assert.fail('unexpected new tab')},
  Services:{io:{newURI:url=>url},scriptSecurityManager:{getSystemPrincipal:()=>null}}
});
assert.equal(mockBrowser.selectedTab,restoredPin);
assert.deepEqual(calls,['close',perplexityURL,'focus']);
console.log('Float Search and sidebar pin regression passed');

// Exercise the actual gesture listeners without a privileged Firefox window.
{
  const source = require('node:fs').readFileSync(__dirname + '/tidy-tabs.uc.js','utf8');
  const install = source.slice(source.indexOf('  function installSplitDrag()'),source.indexOf('  function init()'));
  for (const [vertical,reverse,end] of [[false,false,'drop'],[false,true,'drop'],[true,false,'drop'],[true,true,'escape'],[false,false,'return'],[false,false,'click']]) {
    const win = new EventTarget(), abort = new AbortController();
    const moves = [];
    const pane = i => ({
      isConnected:true, before(){}, querySelector(){return this}, animate(){},
      getBoundingClientRect:()=>({x:vertical?0:i*500,y:vertical?i*500:0,width:500,height:500}),
      style:{getPropertyValue(){return ''},getPropertyPriority(){return ''},setProperty(k,v){this[k]=v}}
    });
    const panes = [pane(0),pane(1)], index = Number(reverse);
    const parent = {children:panes.map(p=>({tab:{linkedBrowser:{closest:()=>p}}}))};
    parent.children.forEach(n=>n.parent=parent);
    win.matchMedia = ()=>({matches:false});
    win.gZenViewSplitter = {splitViewActive:true,getSplitNodeFromTab:()=>parent.children[index],moveSplitPane:(p,d)=>moves.push(d)};
    const bar = {closest:()=>panes[index],setPointerCapture(){},hasPointerCapture:()=>false,style:panes[index].style};
    win.closest = selector=>selector.startsWith('.zen-browser-toolbar') ? bar : null;
    const doc = {createElementNS:()=>({offsetParent:panes[0],style:{},remove(){}})};
    new Function('window','document','abort','gBrowser',install+';installSplitDrag()')(win,doc,abort,{getTabForBrowser:p=>p});
    function send(type,i) {
      win.dispatchEvent(Object.assign(new Event(type), {button:0,buttons:1,isPrimary:true,pointerId:1,key:'Escape',
        clientX:vertical?100:100+i*500,clientY:vertical?10+i*500:10}));
    }
    send('pointerdown',index);
    if(end!=='click') send('pointermove',1-index);
    if(end==='return') send('pointermove',index);
    if(end==='escape') send('keydown',index);
    send('pointerup',1-index);
    assert.deepEqual(moves,end==='drop'?[reverse?-1:1]:[]);
    for(const p of panes) assert.ok(!p.style.transform && !p.style.scale && !p.style.translate);
    abort.abort();
  }
  console.log('Split pane gesture tests passed');
}
