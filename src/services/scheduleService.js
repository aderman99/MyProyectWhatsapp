const { loadExcludedGroups } = require('../services/groupScheduleService');
const { comandoDesactivarGrupo } = require('../commands/acceso');
const { parseCommand } = require('../utils/commandParser');

let timer = null;
let lastMode = null;

function desiredMode(hour = new Date().getHours()) {
    return hour < 8 ? 'restricted' : 'open';
}

async function applySchedule(client) {
    const mode = desiredMode();
    if (mode === lastMode) return;

    const sock = client.getSocket();
    if (!sock || typeof sock.groupSettingUpdate !== 'function') return;

    let participating;
    try {
        participating = await sock.groupFetchAllParticipating();
    } catch (error) {
        console.error('[HORARIO] No se pudieron listar los grupos:', error.message);
        return;
    }

    const excluded = loadExcludedGroups();
    let failed = false;
    
    for (const [groupId] of Object.entries(participating || {})) {
        if (excluded.includes(groupId)) continue;
        try {
            await sock.groupSettingUpdate(
    groupId,
    mode === 'restricted' ? 'announcement' : 'not_announcement'
);

await client.sendText(
    groupId,
    mode === 'restricted'
        ? '🔒 El grupo fue restringido automáticamente.'
        : '🔓 El grupo fue abierto automáticamente.'
);
        } catch (error) {
            failed = true;
            console.error(
                `[HORARIO] No se pudo cambiar ${groupId}:`,
                error.message
            );
        }
    }
    
    // Si algún grupo falló, permite reintentar en el siguiente minuto.
    if(lastMode == restricted){
    const parsed = parseCommand(message.body);
    comandoDesactivarGrupo(parsed, message, client);
    }
    
    if (!failed) {
        lastMode = mode;
    }
}

function startGroupSchedule(client) {
    client.onReady(() => {
        applySchedule(client).catch((error) =>
            console.error('[HORARIO] Error aplicando horario:', error.message)
        );
    });

    if (!timer) {
        timer = setInterval(() => {
            applySchedule(client).catch((error) =>
                console.error('[HORARIO] Error aplicando horario:', error.message)
            );
        }, 60 * 1000);
        timer.unref?.();
    }
}

module.exports = { startGroupSchedule, applySchedule, desiredMode };
