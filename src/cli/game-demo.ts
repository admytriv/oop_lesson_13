import { Game, Healer, Item, Warrior } from '../game';
import { ConsoleLogger } from './logger';

const logger = new ConsoleLogger();
const warrior = new Warrior('Aster');
const healer = new Healer('Luna');
const game = new Game([warrior, healer]);
const charm = new Item('Silver Charm', { armor: 2 }, {
    name: 'Renewal',
    use(actor, target) {
        return `${actor.name} uses Renewal: +${target.heal(12)} HP.`;
    },
});

logger.log('=== INITIAL CHARACTER STATS ===');
logger.log(String(warrior));
logger.log(String(healer));
logger.log('\n=== GAME SIMULATION ===');
logger.log(game.equip(warrior, new Item('Training Gear', { attack: 5, maxHealth: 10 })));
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
