"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const text_1 = require("../text");
const logger_1 = require("./logger");
const logger = new logger_1.ConsoleLogger();
const doc = new text_1.TextFactory('Test Document');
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
