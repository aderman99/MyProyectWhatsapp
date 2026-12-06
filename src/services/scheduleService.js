const { loadExcludedGroups } = require('../services/groupScheduleService');
const { activarGrupo, desactivarGrupo } = require('./groupService');

let timer = null;
let lastMode = null;
let failedGroupIds = new Set();
let activeAttempt = null;

function desiredMode(hour = new Date().getHours()) {
    return hour < 8 ? 'restricted' : 'open';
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

Código para reintentar grupos fallidos
Copilot Chat
Código para reintentar grupos fallidos
scheduleService.js
aderman99/MyProyectWhatsapp
En un grupo me arroja este error [HORARIO] No se pudo cambiar 120363039591480007@g.us: rate-overlimit
rate-overlimit indica que WhatsApp rechazó temporalmente el cambio por exceso de operaciones en poco tiempo. No apunta necesariamente a un problema con ese grupo ni con los permisos del bot.

En tu código hay además un error: failed se inicializa en false, pero nunca se cambia a true. Por eso, aunque falle un grupo, al final se guarda lastMode = mode y la siguiente ejecución sale inmediatamente sin reintentar.

Como mínimo, marca el fallo en el catch y añade una pausa entre cambios:

JavaScript
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Dentro del catch de groupSettingUpdate:
} catch (error) {
    failed = true;
    console.error(
        `[HORARIO] No se pudo cambiar ${groupId}:`,
        error.message
    );
    continue;
}

// Después de procesar cada grupo:
await delay(1500);
La pausa ayuda a reducir los límites de velocidad; si el error persiste, aumenta el intervalo y evita reintentar inmediatamente. Ten en cuenta que, al reintentar todo el horario, volverás a cambiar también los grupos que ya tuvieron éxito. Lo ideal es registrar qué grupos ya se actualizaron para el modo actual y reintentar solo los que fallaron.

Como seria todo el codigo con el arreglo para solo reintentar los que fallaron 
JavaScript
const { loadExcludedGroups } = require('../services/groupScheduleService');
const { activarGrupo, desactivarGrupo } = require('./groupService');

let timer = null;
let lastMode = null;
let failedGroupIds = new Set();
let activeAttempt = null;

function desiredMode(hour = new Date().getHours()) {
    return hour < 8 ? 'restricted' : 'open';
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
        const mode = desiredMode();
        const modeChanged = mode !== lastMode;
        const sock = client.getSocket();

        if (!sock || typeof sock.groupSettingUpdate !== 'function') {
            return;
        }

        let participating;
        try {
            participating = await sock.groupFetchAllParticipating();
        } catch (error) {
            console.error('[HORARIO] No se pudieron listar los grupos:', error.message);
            return;
        }

        // Si cambió el modo, vuelve a evaluar todos los grupos.
        // Si no cambió, solo reintenta los que fallaron anteriormente.
        if (modeChanged) {
            failedGroupIds = new Set();
        }

        const excluded = loadExcludedGroups();

        let allSucceeded = true;
        let retryIds = [];

        if (modeChanged) {
            retryIds = Object.keys(participating || {}).filter(
                groupId => !excluded.includes(groupId)
            );
        } else {
            retryIds = [...failedGroupIds].filter(
                groupId =>
                    participating[groupId] &&
                    !excluded.includes(groupId)
            );
        }

        // No hay nada pendiente.
        if (retryIds.length === 0) {
            lastMode = mode;
            return;
        }

        for (const groupId of retryIds) {
            if (excluded.includes(groupId)) continue;

            const botEsAdmin = await esBotAdmin(client, groupId);

            if (!botEsAdmin) {
                console.warn(
                    `[HORARIO] El bot no es administrador de ${groupId}; se omitió.`
                );
                continue;
            }

            try {
                await sock.groupSettingUpdate(
                    groupId,
                    mode === 'restricted'
                        ? 'announcement'
                        : 'not_announcement'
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
                    await delay(10 * 1000);
                }

                continue;
            }

            try {
                if (mode === 'restricted') {
                    await desactivarGrupo(groupId, { por: 'horario' });
                } else {
                    await activarGrupo(groupId, { por: 'horario' });
                }
            } catch (error) {
                console.warn(
                    `[HORARIO] No se pudo actualizar el grupo ${groupId} en la base local:`,
                    error.message
                );
            }

            // Pausa entre grupos para evitar nuevas limitaciones.
            await delay(3000);
        }

        if (allSucceeded || failedGroupIds.size === 0) {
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
