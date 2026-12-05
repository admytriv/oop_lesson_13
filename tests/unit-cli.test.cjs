const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { CommandRegistry, parse, tokenize, option, required, number } = require('../dist/cli/command');
const { registerPersistence } = require('../dist/cli/commands/persistence');
const { createRegistry } = require('../dist/cli/application');
const { stubIO, mockIO } = require('./helpers/doubles.cjs');

test('CLI registry dispatches request and IO to registered handler', async () => {
    // Arrange
    const registry=new CommandRegistry(); const handler=mock.fn(); const io=mockIO(); registry.register('custom','custom <value>',handler,['all'],['id']);
    // Act
    await registry.execute('custom "two words" --id=7 --all',io);
    // Assert
    assert.equal(handler.mock.callCount(),1); const [request,passedIO]=handler.mock.calls[0].arguments;
    assert.deepEqual(request,{selector:'custom',args:['two words'],options:new Map([['id','7'],['all',true]])}); assert.equal(passedIO,io);
});

test('CLI validation rejects commands before invoking handler', async () => {
    // Arrange
    const registry=new CommandRegistry(); const handler=mock.fn(); const io=mockIO(); registry.register('run','run',handler,[],['id']);
    // Act / Assert
    await registry.execute('   ',io);
    for(const cmd of ['unknown','run --bad x','run --id','run --id 1 --id 2','run "bad']) await assert.rejects(registry.execute(cmd,io));
    assert.equal(handler.mock.callCount(),0);
});

test('CLI parser supports short options, negative positional values and delimiter', () => {
    // Arrange
    const line='call -f two -3 -- --literal';
    // Act
    const result=parse(tokenize(line));
    // Assert
    assert.deepEqual(result,{selector:'call',args:['-3','--literal'],options:new Map([['f','two']])});
});

test('CLI helpers reject blank or invalid inputs', () => {
    // Arrange / Act / Assert
    assert.equal(required(' x ','name'),'x'); assert.equal(number('0','value'),0);
    assert.throws(()=>required(' ','name'),/Required/);
    for(const value of ['','-1','1.2','Infinity']) assert.throws(()=>number(value,'value'),/integer/);
    assert.throws(()=>option(parse(['call','--id'],['id']),'id'),/Missing value/);
});

test('CLI save uses session snapshot and repository mocks', async () => {
    // Arrange
    const data={title:'Doc'}; const session={snapshot:mock.fn(()=>data),restore:mock.fn()};
    const repo={save:mock.fn(),load:mock.fn(),list:mock.fn(),remove:mock.fn()}; const registry=new CommandRegistry(); const io=mockIO(); registerPersistence(registry,'text',session,repo);
    // Act
    await registry.execute('save "my doc"',io);
    // Assert
    assert.equal(session.snapshot.mock.callCount(),1); assert.deepEqual(repo.save.mock.calls[0].arguments,['text','my doc',data]); assert.equal(repo.load.mock.callCount(),0); assert.deepEqual(io.log.mock.calls[0].arguments,['Saved: my doc']);
});

test('CLI load restores returned data, while failing load never restores', async () => {
    // Arrange
    const data={value:5}; const restore=mock.fn(); const repo={load:mock.fn(()=>data)}; const registry=new CommandRegistry(); const io=mockIO(); registerPersistence(registry,'chars',{restore},repo);
    // Act
    await registry.execute('load game',io); repo.load.mock.mockImplementation(()=>{throw new Error('missing');});
    // Assert
    assert.deepEqual(restore.mock.calls[0].arguments,[data]); await assert.rejects(registry.execute('load bad',io),/missing/); assert.equal(restore.mock.callCount(),1); assert.equal(io.log.mock.callCount(),1);
});

test('CLI deletion cancellation does not touch repository', async () => {
    // Arrange
    const repo={remove:mock.fn()}; const registry=new CommandRegistry(); const io=mockIO({'Delete save demo? [y/N] ':'no'}); registerPersistence(registry,'text',{},repo);
    // Act
    await registry.execute('delete-save demo',io);
    // Assert
    assert.equal(io.ask.mock.callCount(),1); assert.equal(repo.remove.mock.callCount(),0); assert.deepEqual(io.log.mock.calls[0].arguments,['Cancelled.']);
});

test('CLI confirmed deletion calls repository with correct mode and name', async () => {
    // Arrange
    const repo={remove:mock.fn()}; const registry=new CommandRegistry(); registerPersistence(registry,'chars',{},repo);
    // Act
    await registry.execute('delete-save demo',stubIO({'Delete save demo? [y/N] ':'так'}));
    // Assert
    assert.equal(repo.remove.mock.callCount(),1); assert.deepEqual(repo.remove.mock.calls[0].arguments,['chars','demo']);
});

test('CLI text dialogue can be tested without a terminal using stub answers', async () => {
    // Arrange
    const registry=createRegistry('text'); const io=stubIO({'Heading title: ':'Unit section'}); const output=mockIO();
    // Act
    await registry.execute('add container heading',io); await registry.execute('pwd',output);
    // Assert
    assert.deepEqual(output.log.mock.calls[0].arguments,['/Unit section']);
});
