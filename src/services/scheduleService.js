const { loadExcludedGroups } = require('../services/groupScheduleService');
const { activarGrupo, desactivarGrupo } = require('./groupService');

let timer = null;
let lastMode = null;
let failedGroupIds = new Set();
let activeAttempt = null;

let nextGroupListAttemptAt = 0;
let groupListFailures = 0;

function desiredMode(hour = new Date().getHours()) {
    return hour < 8 ? 'restricted' : 'open';
}

function debeCerrarGrupo(hour = new Date().getHours()) {
    return hour < 8;
}
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function esBotAdmin(client, groupId) {
    const sock = client.getSocket();

    if (!sock || typeof sock.groupMetadata !== 'function') {
        return false;
    }

    try {
        const metadata = await sock.groupMetadata(groupId);

        const normalizarJid = (jid) => {
            if (typeof jid !== 'string') return null;
            return jid.split(':')[0].split('@')[0];
        };

        const botJids = [
            sock.user?.id,
            sock.user?.lid,
            sock.user?.jid
        ]
            .map(normalizarJid)
            .filter(Boolean);

        const participante = metadata.participants?.find((participant) => {
            const participantJids = [
                participant.id,
                participant.phoneNumber,
                participant.pn
            ]
                .map(normalizarJid)
                .filter(Boolean);

            return participantJids.some((jid) => botJids.includes(jid));
        });

        return Boolean(
            participante &&
            (
                participante.isAdmin === true ||
                participante.isSuperAdmin === true ||
                participante.admin === 'admin' ||
                participante.admin === 'superadmin' ||
                participante.type === 'admin' ||
                participante.type === 'superadmin'
            )
        );
    } catch (error) {
        console.warn(
            `[HORARIO] No se pudieron obtener los administradores de ${groupId}:`,
            error.message
        );
        return false;
    }
}

async function applySchedule(client) {
    if (activeAttempt) {
        return activeAttempt;
    }

    activeAttempt = (async () => {
        //const hora = new Date().getHours();
        const debeCerrar = debeCerrarGrupo();
        const mode = desiredMode();
        const modeChanged = mode !== lastMode;
        const sock = client.getSocket();

        if (!sock || typeof sock.groupSettingUpdate !== 'function') {
            return;
        }

        if (!modeChanged && failedGroupIds.size === 0) {
            return;
        }

        if (modeChanged && Date.now() < nextGroupListAttemptAt) {
            return;
        }

        let participating = {};
        if (modeChanged) {
            try {
                participating = await sock.groupFetchAllParticipating();
                groupListFailures = 0;
                nextGroupListAttemptAt = 0;
            } catch (error) {
                groupListFailures += 1;
                const backoffMs = Math.min(
                    60_000 * 2 ** (groupListFailures - 1),
                    15 * 60_000
                );
                nextGroupListAttemptAt = Date.now() + backoffMs;
                console.error(
                    `[HORARIO] No se pudieron listar los grupos; próximo intento en ${Math.ceil(backoffMs / 60_000)} min:`,
                    error.message
                );
                return;
            }
        }

        const excluded = loadExcludedGroups();

        if (modeChanged) {
            failedGroupIds.clear();
        }

        const retryIds = modeChanged
            ? Object.keys(participating || {}).filter(id => !excluded.includes(id))
            : [...failedGroupIds].filter(
                  id => participating[id] && !excluded.includes(id)
              );

        if (retryIds.length === 0) {
            lastMode = mode;
            return;
        }

        for (const groupId of retryIds) {
            if (excluded.includes(groupId)) continue;

            const botEsAdmin = await esBotAdmin(client, groupId);

            if (debeCerrar) {
                    await desactivarGrupo(groupId, { por: 'horario' });
                console.warn(
                    `[HORARIO] El bot cerro el grupo ${groupId}.`
                );
                //await client.sendText(groupId, '💤 El Bot se encuentra durmiendo💤');
                                      
                } else {
                    await activarGrupo(groupId, { por: 'horario' });
                console.warn(
                    `[HORARIO] El bot activo el grupo ${groupId}.`
                );
                //await client.sendText(groupId, '✨ El Bot ah Despertado Correctamente.');
            }

            if (!botEsAdmin) {
                console.warn(
                    `[HORARIO] El bot no es administrador de ${groupId}; se omitió.`
                );
                failedGroupIds.delete(groupId);
                continue;
            }
            
            try {  
                await sock.groupSettingUpdate(
                    groupId,
                    mode === 'restricted'
                        ? 'announcement'
                        : 'not_announcement'
                );

                console.warn(
                    `[HORARIO] El bot cambio grupo ${groupId}.`
                );
                failedGroupIds.delete(groupId);
                
            } catch (error) {
                allSucceeded = false;
                failedGroupIds.add(groupId);

                console.error(
                    `[HORARIO] No se pudo cambiar ${groupId}:`,
                    error.message
                );

                // Espera adicional para sobrelímite de WhatsApp.
                if (error.message === 'rate-overlimit') {
                    await delay(3 * 1000);
                }

                continue;
            }

            // Pausa entre grupos para evitar nuevas limitaciones.
            await delay(4000);
        }

        if (failedGroupIds.size === 0) {
            lastMode = mode;
        } else {
            console.warn(
                `[HORARIO] Fallaron ${failedGroupIds.size} grupo(s). Solo serán reintentados en el siguiente minuto.`
            );
        }
    })();

    try {
        await activeAttempt;
    } finally {
        activeAttempt = null;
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
