// Synthetic records in the public API's documented JSON shape; not a live response.
const amber = {
    name:'Amber', title:'Gliding Champion', vision:'Pyro', vision_key:'PYRO',
    weapon:'Bow', weapon_type:'BOW', rarity:4, nation:'Mondstadt',
    affiliation:'Knights of Favonius', birthday:'0000-08-10', release:'2020-09-28',
    constellation:'Lepus', description:'Synthetic test description.',
    skillTalents:[{name:'Example active',unlock:'Normal Attack',type:'NORMAL_ATTACK',description:'Active test text.',upgrades:[{name:'Test coefficient',value:'42%'}]}],
    passiveTalents:[{name:'Example passive',unlock:'Ascension 1',level:1,description:'Passive test text.'}],
    constellations:[{name:'Example constellation',unlock:'Constellation Lv. 1',level:1,description:'Constellation test text.'}],
    futureField:{ignored:true}
};
const lisa = {name:'Lisa',rarity:4,vision:'Electro',weapon:'Catalyst',description:'Another test character.'};
const jean = {name:'Jean',rarity:5,vision:'Anemo',weapon:'Sword'};
module.exports={amber,lisa,jean};
