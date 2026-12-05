"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const game_1 = require("../game");
const logger_1 = require("./logger");
const logger = new logger_1.ConsoleLogger();
const warrior = new game_1.Warrior('Aster');
const healer = new game_1.Healer('Luna');
const game = new game_1.Game([warrior, healer]);
const charm = new game_1.Item('Silver Charm', { armor: 2 }, {
    name: 'Renewal',
    use(actor, target) {
        return `${actor.name} uses Renewal: +${target.heal(12)} HP.`;
    },
});
logger.log('=== INITIAL CHARACTER STATS ===');
logger.log(String(warrior));
logger.log(String(healer));
logger.log('\n=== GAME SIMULATION ===');
logger.log(game.equip(warrior, new game_1.Item('Training Gear', { attack: 5, maxHealth: 10 })));
logger.log(game.equip(healer, charm));
logger.log(game.defend(healer));
logger.log(game.attack(warrior, healer));
logger.log(game.attack(healer, warrior));
logger.log(game.useAbility(warrior, 'Power Strike', healer));
logger.log(game.useAbility(healer, 'Restoration'));
logger.log(game.useAbility(healer, 'Renewal', warrior));
logger.log('\n=== FINAL CHARACTER STATS ===');
logger.log(String(warrior));
logger.log(String(healer));
