const fs = require('fs');
const path = require('path');

const EXCLUSIONS_FILE = path.join(__dirname, '..', '..', 'data', 'grupos_excluidos.json');

function ensureDataDirectory() {
    fs.mkdirSync(path.dirname(EXCLUSIONS_FILE), { recursive: true });
}

function loadExcludedGroups() {
    try {
        if (fs.existsSync(EXCLUSIONS_FILE)) {
            const value = JSON.parse(fs.readFileSync(EXCLUSIONS_FILE, 'utf8'));
            if (Array.isArray(value)) return [...new Set(value.filter(Boolean))];
        }
    } catch (error) {
        console.error('[HORARIO] Error leyendo exclusiones:', error.message);
    }
    return [];
}

function saveExcludedGroups(groups) {
    ensureDataDirectory();
    const unique = [...new Set(groups.filter(Boolean))];
    const temporary = EXCLUSIONS_FILE + '.tmp';
    fs.writeFileSync(temporary, JSON.stringify(unique, null, 2));
    fs.renameSync(temporary, EXCLUSIONS_FILE);
    return unique;
}

function isExcludedGroup(groupId) {
    return loadExcludedGroups().includes(groupId);
}

module.exports = {
    EXCLUSIONS_FILE,
    loadExcludedGroups,
    saveExcludedGroups,
    isExcludedGroup
};
