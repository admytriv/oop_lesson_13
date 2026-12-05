"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.immutableProfile = immutableProfile;
/** Defensive immutable snapshot, including nested talent and constellation arrays. */
function immutableProfile(p) {
    return Object.freeze({ ...p,
        talents: Object.freeze(p.talents.map(t => Object.freeze({ ...t,
            ...(t.upgrades ? { upgrades: Object.freeze(t.upgrades.map(u => Object.freeze({ ...u }))) } : {})
        }))),
        ...(p.details ? { details: Object.freeze({ ...p.details,
                ...(p.details.constellations ? { constellations: Object.freeze(p.details.constellations.map(c => Object.freeze({ ...c }))) } : {})
            }) } : {})
    });
}
