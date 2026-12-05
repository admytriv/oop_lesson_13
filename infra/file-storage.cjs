// Node adapter. Atomic replacement prevents partially written JSON files.
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
class FileStorage {
    constructor(file) { this.file = path.resolve(file); }
    read() { try { return fs.readFileSync(this.file,'utf8'); } catch (error) { if (error.code === 'ENOENT') return undefined; throw error; } }
    write(content) {
        fs.mkdirSync(path.dirname(this.file),{recursive:true});
        const temp = `${this.file}.${randomUUID()}.tmp`;
        try { fs.writeFileSync(temp,content,{encoding:'utf8',mode:0o600,flag:'wx'}); fs.renameSync(temp,this.file); }
        finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
    }
}
module.exports = { FileStorage };
