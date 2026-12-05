import { TextFactory } from '../text';
import { ConsoleLogger } from './logger';

const logger = new ConsoleLogger();
const doc = new TextFactory('Test Document');
doc.addParagraph('Some thoughts...')
    .addHeading('Top:')
    .addParagraph('This is a line.')
    .addParagraph('This is another line.')
    .addHeading('Inner:')
    .addParagraph('This is an inner line.')
    .addLink('TypeScript handbook', 'https://www.typescriptlang.org/docs/')
    .addImage('assets/typescript.svg', 'TypeScript illustration')
    .up()
    .addParagraph('Some closure...');
logger.log(doc.render());
logger.log('\n=== TABLE OF CONTENTS ===\n');
logger.log(doc.build().tableOfContents());
