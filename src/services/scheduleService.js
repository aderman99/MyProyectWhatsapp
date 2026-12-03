const { loadExcludedGroups } = require('../services/groupScheduleService');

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
    for (const [groupId] of Object.entries(participating || {})) {
        if (excluded.includes(groupId)) continue;
        try {
            await sock.groupSettingUpdate(
                groupId,
                mode === 'restricted' ? 'announcement' : 'not_announcement'
            );
        } catch (error) {
            console.error(`[HORARIO] No se pudo cambiar ${groupId}:`, error.message);
        }
    }
    lastMode = mode;

    if(lastMode = not_announcement){
    const parsed = parseCommand(message.body);
    comandoDesactivarGrupo(parsed, message, client);
    }else{

    }

    const hour = new Date().getHours();
        await client.sendText(groupId,
            '⏰ CONTROL AUTOMÁTICO DE GRUPOS\n\n' +
            '🌙 Apagado: 00:00\n' +
            '☀️ Encendido: 08:00\n\n' +
            `📌 Grupos excluidos: ${excluded.length}\n` +
            `🔄 Estado horario: ${hour < 8 ? 'GRUPOS RESTRINGIDOS' : 'GRUPOS ABIERTOS'}`
        );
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
