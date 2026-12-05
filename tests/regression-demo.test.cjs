const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { ConsoleLogger } = require('../dist/infra/logger');

for (const [name, entry] of [
    ['text', 'dist/demo/text-demo.js'],
    ['game', 'dist/demo/game-demo.js'],
    ['factory', 'dist/cli/factory-demo.js'],
]) test(`Regression: ${name} demo matches practical 5 output`, () => {
    // Arrange
    const expected = readFileSync(`docs/${name}-demo.txt`, 'utf8').replace(/\r\n/g,'\n');
    // Act
    const result = spawnSync(process.execPath, [entry], {encoding:'utf8'});
    // Assert
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.replace(/\r\n/g,'\n'), expected);
});

test('Infra ConsoleLogger sends message to console exactly once', t => {
    // Arrange
    const log = t.mock.method(console, 'log', () => {});
    const logger = new ConsoleLogger();
    // Act
    logger.log('message');
    // Assert
    assert.equal(log.mock.callCount(),1);
    assert.deepEqual(log.mock.calls[0].arguments,['message']);
});
