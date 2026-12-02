const { loadExcludedGroups, saveExcludedGroups } = require('../services/groupScheduleService');

function isGroupAdmin(metadata, senderId) {
    const participant = (metadata.participants || []).find((item) =>
        item.id._serialized === senderId
    );

    if (!metadata) return false;
    if (metadata.fromMe) return true;
    return OWNER_NUMBERS.includes(soloDigitos(metadata.author || metadata.from));
    
    return !!participant && (
        participant.isAdmin === true ||
        participant.isSuperAdmin === true ||
        participant.type === 'admin' ||
        participant.type === 'superadmin'
    );
}

function isGroupChat(message) {
    return message.from && message.from.endsWith('@g.us');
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

    if (!isGroupAdmin(metadata, message.author || message.from)) {
        await client.sendText(message.from, '❌ Solo los administradores pueden utilizar estos comandos.');
        return;
    }

    let excluded = loadExcludedGroups();
    const groupId = message.from;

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
