const { loadExcludedGroups, saveExcludedGroups } = require('../services/groupScheduleService');
const { error, success, info, warn } = require('../config/branding');
const db = require('../config/database');
const { getGrupoById } = require('../services/groupService');
const logger = require('../utils/logger');
const {
    ACCESO,
    CLAVE_ACTIVACION,
    esAdmin,
    esGrupo,
    normalizarJid,
    jidDeNumero
} = require('../services/accessService');
const {
    activarUsuario,
    desactivarUsuario,
    getUserById,
    listarUsuarios
} = require('../services/userService');
const {
    activarGrupo,
    desactivarGrupo,
    listarGrupos
} = require('../services/groupService');

function isGroupChat(message) {
    return message.from && message.from.endsWith('@g.us');
}

function exigirAdmin(message) {
    return esAdmin(message);
}

async function gestionarHorario(parsed, message, client) {
    if (!isGroupChat(message)) {
        await client.sendText(message.from, 'Este comando solo puede usarse dentro de un grupo.');
        return;
    }

    let metadata;
    try {
        metadata = await client.getGroupMetadata(message.from);
    } catch {
        await client.sendText(message.from, '❌ No se pudo obtener la información del grupo.');
        return;
    }

   // if (!isGroupAdmin(metadata, message.author || message.from)) {
   //     await client.sendText(message.from, '❌ Solo los administradores pueden utilizar estos comandos.');
    //    return;
   // }

    let excluded = loadExcludedGroups();
    const groupId = message.from;

    if (!exigirAdmin(message)) {
        await client.sendText(message.from, '❌ Solo los administradores pueden utilizar estos comandos.');
        return;
    }

    if (parsed.command === 'cerrargrupo') {
    const sock = client.getSocket();

    if (!sock || typeof sock.groupSettingUpdate !== 'function') {
        await client.sendText(groupId, '❌ No se pudo acceder al grupo.');
        return;
    }

    try {
        await sock.groupSettingUpdate(groupId, 'announcement');
        await client.sendText(
            groupId,
            `🔒 El grupo "${metadata.subject || groupId}" ha sido cerrado manualmente.`
        );
    } catch (error) {
        await client.sendText(groupId, '❌ No se pudo cerrar el grupo.');
    }
    return;
    }
        
const mode = desiredMode();
if (mode === 'restricted') {
        grupo = await desactivarGrupo(groupId, { por: 'horario' });

        if (!grupo) {
            console.warn(
                `[HORARIO] No se pudo desactivar ${groupId} en la base local.`
            );
        }
    } else {
        grupo = await activarGrupo(groupId, { por: 'horario' });

        if (!grupo) {
            console.warn(
                `[HORARIO] No se pudo activar ${groupId} en la base local.`
            );
        }
}
    
if (parsed.command === 'abrirgrupo') {
    const sock = client.getSocket();

    if (!sock || typeof sock.groupSettingUpdate !== 'function') {
        await client.sendText(groupId, '❌ No se pudo acceder al grupo.');
        return;
    }

    try {
        await sock.groupSettingUpdate(groupId, 'not_announcement');
        await client.sendText(
            groupId,
            `🔓 El grupo "${metadata.subject || groupId}" ha sido abierto manualmente.`
        );
    } catch (error) {
        await client.sendText(groupId, '❌ No se pudo abrir el grupo.');
    }
    return;
}

    if (parsed.command === 'excluirgrupo') {
        excluded = saveExcludedGroups([...excluded, groupId]);
        await client.sendText(groupId,
            `✅ El grupo "${metadata.subject || groupId}" ha sido excluido del horario automático.`
        );
        return;
    }

    if (parsed.command === 'incluirgrupo') {
        excluded = saveExcludedGroups(excluded.filter((id) => id !== groupId));
        await client.sendText(groupId,
            `✅ El grupo "${metadata.subject || groupId}" vuelve al horario automático.`
        );
        return;
    }

    if (parsed.command === 'listarexcluidos') {
        if (excluded.length === 0) {
            await client.sendText(groupId, 'No hay grupos excluidos.');
            return;
        }

        const names = [];
        for (const id of excluded) {
            try {
                const info = await client.getGroupMetadata(id);
                names.push(`• ${info.subject || id}`);
            } catch {
                names.push(`• ${id}`);
            }
        }
        await client.sendText(groupId, '📋 GRUPOS EXCLUIDOS:\n\n' + names.join('\n'));
        return;
    }

    if (parsed.command === 'estadohorario') {
        const hour = new Date().getHours();
        await client.sendText(groupId,
            '⏰ CONTROL AUTOMÁTICO DE GRUPOS\n\n' +
            '🌙 Apagado: 00:00\n' +
            '☀️ Encendido: 08:00\n\n' +
            `📌 Grupos excluidos: ${excluded.length}\n` +
            `🔄 Estado horario: ${hour < 8 ? 'GRUPOS RESTRINGIDOS' : 'GRUPOS ABIERTOS'}`
        );
    }
}

module.exports = { gestionarHorario };
