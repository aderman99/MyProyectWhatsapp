const { loadExcludedGroups } = require('../services/groupScheduleService');
const { activarGrupo, desactivarGrupo } = require('./groupService');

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
            mode === 'restricted'
                ? 'announcement'
                : 'not_announcement'
        );
    } catch (error) {
        failed = true;
        console.error(
            `[HORARIO] No se pudo cambiar ${groupId}:`,
            error.message
        );
        continue;
    }

    let grupo;

    if (mode === 'restricted') {
        grupo = await desactivarGrupo(groupId, { por: 'horario' });

        if (!grupo) {
            failed = true;
            console.warn(
                `[HORARIO] No se pudo desactivar ${groupId} en la base local.`
            );
        }
    } else {
        grupo = await activarGrupo(groupId, { por: 'horario' });

        if (!grupo) {
            failed = true;
            console.warn(
                `[HORARIO] No se pudo activar ${groupId} en la base local.`
            );
        }
    }

    try {
        await client.sendText(
            groupId,
            mode === 'restricted'
                ? '🔒 El grupo fue restringido automáticamente.'
                : '🔓 El grupo fue abierto automáticamente.'
        );
    } catch (error) {
        console.warn(
            `[HORARIO] No se pudo enviar el aviso a ${groupId}:`,
            error.message
        );
    }
}
    
    // Si algún grupo falló, permite reintentar en el siguiente minuto.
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
