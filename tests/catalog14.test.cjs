const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const {decodeCharacter} = require('../dist/data/remote-mapper');
const {readProfile} = require('../dist/data/character-mapper');
const {CharacterCatalogService,filterProfiles} = require('../dist/core/character-catalog');
const {CharacterViewModelMapper} = require('../dist/presentation/character-view-model');
const {CharacterSession} = require('../dist/cli/commands/characters');
const {createCLI} = require('../dist/cli/application');
const {GenshinClient} = require('../dist/infra/genshin-client');
const {JsonRepository} = require('../dist/data/repository');
const {MemoryStorage} = require('../dist/infra/memory-storage');
const {amber,lisa,jean} = require('./fixtures/catalog14.cjs');
const profiles = [decodeCharacter('lisa',lisa),decodeCharacter('jean',jean),decodeCharacter('amber',amber)];
const byId = new Map(profiles.map(p=>[p.id,p]));
function source() { const calls=[]; return {calls,list:async kind=>{calls.push(kind);return ['lisa','amber','jean','amber'];},character:async id=>{calls.push(id);if(!byId.has(id))throw Error('Unknown profile');return byId.get(id);}}; }
async function command(cli,line) {const logs=[];await cli.execCommand(line,{log:x=>logs.push(x),ask:async()=>{throw Error('Unexpected dialog');}});return logs.join('\n');}

test('API mapper normalizes biography and snake_case keys',()=>{
    const p=decodeCharacter('amber',amber);
    assert.equal(p.name,'Amber');assert.equal(p.details.title,'Gliding Champion');assert.equal(p.details.nation,'Mondstadt');
    assert.equal(p.details.visionKey,'PYRO');assert.equal(p.details.weaponType,'BOW');assert.equal(p.details.birthday,'0000-08-10');
    assert.equal(p.details.release,'2020-09-28');assert.equal(p.details.affiliation,'Knights of Favonius');assert.equal(p.details.constellation,'Lepus');
    assert.equal(p.futureField,undefined);
});
test('Talent kinds, unlocks, upgrades and constellations are structured',()=>{
    const p=byId.get('amber');assert.deepEqual(p.talents.map(t=>t.kind),['active','passive']);
    assert.equal(p.talents[0].type,'NORMAL_ATTACK');assert.equal(p.talents[0].unlock,'Normal Attack');assert.deepEqual(p.talents[0].upgrades,[{name:'Test coefficient',value:'42%'}]);
    assert.equal(p.talents[1].level,1);assert.equal(p.details.constellations[0].level,1);
});
test('Missing and null optional API data are tolerated without invented facts',()=>{
    const p=decodeCharacter('jean',{...jean,skillTalents:null,nation:null,constellations:null});
    assert.deepEqual(p.talents,[]);assert.deepEqual(p.details,{});assert.equal(p.description,'');
    assert.equal(decodeCharacter('jean',{...jean,skillTalents:[{name:'Test'}]}).talents[0].description,'');
});
test('Invalid required fields or identifier are rejected',()=>{
    for(const raw of [null,[],{}, {...amber,name:' '},{...amber,rarity:6},{...amber,rarity:'4'},{...amber,description:123}]) assert.throws(()=>decodeCharacter('amber',raw));
    assert.throws(()=>decodeCharacter('../amber',amber),/ID/);
});
test('Malformed nested arrays and typed fields fail explicitly',()=>{
    for(const raw of [{...amber,skillTalents:{}},{...amber,passiveTalents:[null]},{...amber,skillTalents:[{name:'A',upgrades:[{name:'U',value:{}}]}]},{...amber,constellations:[{name:'C',level:-1}]},{...amber,nation:2}]) assert.throws(()=>decodeCharacter('amber',raw));
});
test('Immutable profiles do not share mutable nested API objects',()=>{
    const raw=structuredClone(amber), p=decodeCharacter('amber',raw);raw.skillTalents[0].upgrades[0].value='changed';raw.constellations[0].name='changed';
    assert.equal(p.talents[0].upgrades[0].value,'42%');assert.equal(p.details.constellations[0].name,'Example constellation');
    for(const v of [p,p.details,p.talents,p.talents[0],p.talents[0].upgrades,p.talents[0].upgrades[0],p.details.constellations,p.details.constellations[0]]) assert.ok(Object.isFrozen(v));
});
test('Old lesson-13 save shape stays readable',()=>{
    const old={id:'old',name:'Old',rarity:4,description:'',vision:'Pyro',weapon:'Bow',talents:[{name:'T',description:'D'}]};
    assert.deepEqual(readProfile(old),old);
    assert.throws(()=>readProfile({...old,talents:[{name:'T'}]}));
});
test('Enriched profile survives actual session snapshot and restore',()=>{
    const s=new CharacterSession(), id=s.importCharacter(byId.get('amber'));
    const saved=JSON.parse(JSON.stringify(s.snapshot())), restored=new CharacterSession();restored.restore(saved);
    assert.deepEqual(restored.details(id).profile,byId.get('amber'));
    assert.ok(Object.isFrozen(restored.details(id).profile.details.constellations[0]));
});
test('Pure filtering supports name, title, ID, element, weapon and rarity',()=>{
    assert.deepEqual(filterProfiles(profiles).map(p=>p.id),['amber','jean','lisa']);
    assert.deepEqual(filterProfiles(profiles,{search:' GLIDING ',vision:'pyro',weapon:'bow',rarity:4}).map(p=>p.id),['amber']);
    assert.deepEqual(filterProfiles(profiles,{rarity:4}).map(p=>p.id),['amber','lisa']);
    assert.deepEqual(filterProfiles(profiles,{vision:'hydro'}),[]);assert.equal(profiles[0].id,'lisa');
    assert.throws(()=>filterProfiles(profiles,{rarity:0}),/Rarity/);
});
test('Core service exposes typed details and cached unique index to any UI',async()=>{
    const s=source(), service=new CharacterCatalogService(s);assert.deepEqual(await service.list(),['amber','jean','lisa']);
    assert.deepEqual(await service.list(),['amber','jean','lisa']);assert.equal((await service.detail('lisa')).name,'Lisa');
    assert.deepEqual((await service.browse({vision:'Pyro'})).map(p=>p.id),['amber']);assert.equal(s.calls.filter(x=>x==='characters').length,1);
});
test('Invalid browse query does not start I/O; error does not become empty result',async()=>{
    const s=source(), service=new CharacterCatalogService(s);await assert.rejects(service.browse({rarity:9}),/Rarity/);assert.deepEqual(s.calls,[]);
    const bad=new CharacterCatalogService({list:async()=>['missing'],character:s.character});await assert.rejects(bad.browse(),/Unknown profile/);
});
test('Browse bounds concurrent remote requests to four',async()=>{
    let active=0, max=0;const service=new CharacterCatalogService({list:async()=>Array.from({length:11},(_,i)=>`c${i}`),character:async id=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,2));active--;return {...byId.get('amber'),id};}});
    assert.equal((await service.browse()).length,11);assert.equal(max,4);
});
test('GUI card and detail models are JSON-serializable and use configurable image base',()=>{
    const mapper=new CharacterViewModelMapper('https://images.example/');const p=byId.get('amber'), card=mapper.card(p), detail=mapper.detail(p);
    assert.deepEqual(card,{id:'amber',name:'Amber',rarity:4,element:'Pyro',weapon:'Bow',iconUrl:'https://images.example/characters/amber/icon'});
    assert.equal(detail.cardUrl,'https://images.example/characters/amber/card');assert.equal(detail.details.nation,'Mondstadt');assert.deepEqual(JSON.parse(JSON.stringify(detail)),detail);
    assert.deepEqual(mapper.detail({id:'old',name:'Old',rarity:4,vision:'',weapon:'',description:'',talents:[]}).details,{});
});
test('End-to-end HTTP JSON decoding, core query, GUI mapping and CLI presentation',async t=>{
    const payloads={'/characters':['lisa','amber','jean'],'/characters/amber':amber,'/characters/lisa':lisa,'/characters/jean':jean};
    const server=http.createServer((req,res)=>{const data=payloads[req.url];res.writeHead(data?200:404,{'Content-Type':'application/json'});res.end(JSON.stringify(data??{error:'missing'}));});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
    const base=`http://127.0.0.1:${server.address().port}`, client=new GenshinClient(base), service=new CharacterCatalogService(client);
    const cards=(await service.browse({rarity:4})).map(p=>new CharacterViewModelMapper(base).card(p));assert.deepEqual(cards.map(c=>c.id),['amber','lisa']);
    const cli=createCLI('chars',new JsonRepository(new MemoryStorage()),client,base);
    assert.match(await command(cli,'browse --vision Pyro --rarity 4'),/Matches: 1\nAmber/);
    assert.match(await command(cli,'show amber'),/Nation: Mondstadt[\s\S]*Constellation: Example constellation/);
    await assert.rejects(command(cli,'browse --rarity 6'),/Rarity/);
});
