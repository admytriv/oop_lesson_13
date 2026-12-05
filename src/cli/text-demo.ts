import { Heading, Image, Link, Paragraph, Text } from '../text';
import { ConsoleLogger } from './logger';

const logger = new ConsoleLogger();
const article = new Text();
article.add(new Heading('A guide to learning TypeScript'));
article.add(new Paragraph('TypeScript adds static types to JavaScript.'));
article.add(new Heading('Getting started', 2));
article.add(new Image('assets/typescript.svg', 'TypeScript illustration'));
article.add(new Paragraph('Create a project and enable strict type checking.'));
article.add(new Heading('Resources', 3));
article.add(new Link('Official handbook', 'https://www.typescriptlang.org/docs/'));
article.add(new Paragraph('Temporary paragraph.'));
article.remove(7);
article.move(3, 4);

logger.log('=== ARTICLE ===\n');
logger.log(String(article));
logger.log('\n=== TABLE OF CONTENTS ===\n');
logger.log(article.tableOfContents());
logger.log('\nOperations demonstrated: add, remove, move and render.');
