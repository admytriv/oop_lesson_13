const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { JsonRepository } = require('../dist/data/repository');
const v = require('../dist/data/validation');
const { readAbility, readBonus } = require('../dist/data/character-mapper');
const { restoreText, describeText } = require('../dist/data/text-mapper');
const { Displayer, TextDto } = require('../dist/infra/display');
const { FakeStorage } = require('./helpers/doubles.cjs');
const { Readable, Writable } = require('node:stream');
const { terminal, EndOfInput } = require('../infra/terminal.cjs');

for (const [label, fn, good, bad] of [
    ['object',v.object,{},[null,[],1]], ['string',v.string,'x',[1,null]],
    ['integer',v.integer,0,[-1,1.2,Infinity,'1']], ['finite',v.finite,1.5,[-1,NaN,Infinity,'1']],
    ['array',v.array,[],[{},null]], ['bool',v.bool,false,[0,'false']],
    ['id',x=>v.id(x,'t'),'t12',['a1','t0','t01','t9007199254740992']],
]) test(`Data validation: ${label} accepts correct data and rejects invalid values`, () => {
    // Arrange: table inputs.
    // Act / Assert
    assert.deepEqual(fn(good),good); for(const value of bad) assert.throws(()=>fn(value));
});

test('Data repository writes serializable data to fake storage with injected clock', () => {
    // Arrange
    const storage = new FakeStorage(); const now = mock.fn(()=>'2026-01-01T00:00:00.000Z');
    const repo = new JsonRepository(storage,now);
    // Act
    repo.save('text','demo',{title:'A'});
    // Assert
    assert.deepEqual(JSON.parse(storage.read()),{version:1,saves:[{mode:'text',name:'demo',modified:'2026-01-01T00:00:00.000Z',data:{title:'A'}}]});
    assert.equal(now.mock.callCount(),1);
});

test('Data repository propagates storage failure and calls write once', () => {
    // Arrange
    const error = new Error('storage unavailable');
    const storage = {read:mock.fn(()=>undefined),write:mock.fn(()=>{throw error;})};
    const repo = new JsonRepository(storage);
    // Act / Assert
    assert.throws(()=>repo.save('chars','x',{}),e=>e===error);
    assert.equal(storage.read.mock.callCount(),1); assert.equal(storage.write.mock.callCount(),1);
});

test('Data repository does not write for rejected save or missing deletion', () => {
    // Arrange
    const storage = {read:mock.fn(()=>undefined),write:mock.fn()}; const repo = new JsonRepository(storage);
    // Act / Assert
    assert.throws(()=>repo.save('text',' ',{}),/name/); assert.throws(()=>repo.remove('text','missing'),/not found/);
    assert.equal(storage.write.mock.callCount(),0);
});

test('Data repository rejects duplicate or invalid records', () => {
    // Arrange
    const row = {mode:'text',name:'x',modified:'2026-01-01T00:00:00.000Z',data:{}};
    const store = new FakeStorage(); const repo = new JsonRepository(store);
    // Act / Assert
    for(const saves of [[row,row],[{...row,mode:'bad'}],[{...row,modified:'bad'}],[{...row,name:''}],[{mode:'text',name:'x',modified:row.modified}]]) {
        store.write(JSON.stringify({version:1,saves})); assert.throws(()=>repo.list('text'));
    }
});

test('Data character mapper validates effect and bonus models', () => {
    // Arrange / Act / Assert
    assert.deepEqual(readAbility({kind:'attack',name:'A',amount:2}),{kind:'attack',name:'A',amount:2});
    assert.deepEqual(readBonus({attack:2.5}),{attack:2.5});
    assert.throws(()=>readAbility({kind:'unknown',name:'A'}),/effect/);
    assert.throws(()=>readBonus({unknown:2}),/statistic/);
    assert.throws(()=>readBonus({armor:-1}),/number/);
});

test('Data text mapper round trips all supported model variants', () => {
    // Arrange
    const models=[{kind:'root',title:'Doc'},{kind:'heading',title:'H',level:1},{kind:'paragraph',content:'P'},{kind:'link',content:'L',url:'/l'},{kind:'image',content:'I',source:'/i'}];
    // Act
    const actual=models.map(m=>describeText(restoreText(m,m.kind==='root')));
    // Assert
    assert.deepEqual(actual,models);
});

test('Data text mapper rejects illegal roots and unknown types', () => {
    // Arrange / Act / Assert
    assert.throws(()=>restoreText({kind:'paragraph',content:'P'},true),/root/);
    assert.throws(()=>restoreText({kind:'root'},false),/root/);
    assert.throws(()=>restoreText({kind:'unknown'},false),/type/);
    assert.throws(()=>restoreText({kind:'heading',title:'H',level:7},false),RangeError);
});

test('Infra display uses injected output and renders exactly once', () => {
    // Arrange
    const output=mock.fn(); const render=mock.fn(()=>'object'); const display=new Displayer(output);
    // Act
    display.display({render}); display.display('raw');
    // Assert
    assert.equal(render.mock.callCount(),1); assert.deepEqual(output.mock.calls.map(c=>c.arguments),[['object'],['raw']]);
});

test('Infra DTO captures a snapshot and does not rerender source', () => {
    // Arrange
    const render=mock.fn(()=> 'original'); const dto=new TextDto({render}); render.mock.mockImplementation(()=> 'changed');
    // Act
    const results=[dto.render(),dto.render()];
    // Assert
    assert.deepEqual(results,['original','original']); assert.equal(render.mock.callCount(),1);
});

test('Infra terminal adapter handles prompts, output and end of input', async () => {
    // Arrange
    let written=''; const input=Readable.from(['yes\n']); const output=new Writable({write(chunk,enc,done){written+=chunk.toString();done();}}); const io=terminal(input,output);
    try {
        // Act
        const answer=await io.ask('Confirm: '); io.log('OK');
        // Assert
        assert.equal(answer,'yes'); assert.equal(written,'Confirm: OK\n'); await assert.rejects(io.ask('Again: '),EndOfInput);
    } finally {io.close();}
});
