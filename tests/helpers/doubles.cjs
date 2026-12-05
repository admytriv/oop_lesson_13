const { mock } = require('node:test');

// Fake: a working in-memory implementation of the Storage contract.
class FakeStorage {
    constructor(content) { this.content = content; }
    read() { return this.content; }
    write(content) { this.content = content; }
}

// Stub: predefined answers selected by the prompt.
function stubIO(answers = {}) {
    return {
        async ask(prompt) {
            if (!Object.hasOwn(answers, prompt)) throw new Error(`Unexpected prompt: ${prompt}`);
            return answers[prompt];
        },
        log() {},
    };
}

// Mock: records calls and supports a configured return value or error.
function mockIO(answers = {}) {
    const stub = stubIO(answers);
    return { ask: mock.fn(stub.ask), log: mock.fn() };
}
module.exports = { FakeStorage, stubIO, mockIO };
