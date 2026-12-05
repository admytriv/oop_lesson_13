const character = {name:'Amber',rarity:4,description:'A fictional adventurer in this test fixture.',vision:'Pyro',weapon:'Bow',skillTalents:[{name:'Test talent',description:'Illustrative game ability.'}],passiveTalents:[{name:'Test passive',description:'Illustrative passive.'}]};
const weapon = {name:'Favonius Warbow',rarity:4,baseAttack:41,type:'Bow'};
const responses = {'/characters':['amber'],'/weapons':['favonius-warbow'],'/characters/amber':character,'/weapons/favonius-warbow':weapon};
function fixture() { const calls=[]; const fetcher=async url=>{const path=new URL(url).pathname; calls.push(path); return {ok:Object.hasOwn(responses,path),status:Object.hasOwn(responses,path)?200:404,json:async()=>structuredClone(responses[path])};}; return {calls,fetcher,character,weapon}; }
module.exports={fixture,responses};
