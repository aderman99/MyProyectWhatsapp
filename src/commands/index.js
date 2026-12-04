const { showMenu } = require('./menu');
const { handleAICommand } = require('./ai');
const { generateImage, generateImageAI } = require('./image');
const { processVoiceCommand } = require('./voice');
const { executeTagAll } = require('./tagAll');
const { processTikTokCommand } = require('./tiktok');
const { processYouTubeCommand } = require('./youtube');
const { showCreatorInfo } = require('./creator');
const { processStickerCommand } = require('./sticker');
const { processStickerSonidoCommand } = require('./stickerSonido');
const { showStatus } = require('./status');
const { gestionarAcceso } = require('./acceso');
const { gestionarHorario } = require('./horario');
const { comandoReg, comandoPerfil } = require('./registro');
const { error } = require('../config/branding');
const { tryAcquireHeavy } = require('../utils/rateLimiter');
const { getUserById } = require('../services/userService');

const HEAVY_COMMANDS = new Set([
    'ia', 'img', 'editar', 'editar-ia', 'edit', 'img-ia', 'voz',
    'tiktok', 'tk', 'yt', 's', 'st', 'sticker', 'sts', 'sta', 'stickersonido', 'contexto'
]);

const PROFILE_REQUIRED_COMMANDS = new Set([
    'tiktok', 'tk', 'yt', 'voz',
    's', 'st', 'sticker',
    'sts', 'sta', 'stickersonido','contexto'
]);

async function dispatchCommand(parsed, message, client) {
    switch (parsed.command) {
        case 'menu':
        case 'ayuda':
            await showMenu(client, message, message.author || message.from);
            break;
        case 'creador':
        case 'owner':
        case 'redes':
            await showCreatorInfo(client, message);
            break;
        //case 'ia': await handleAICommand(message, client); break;
        //case 'img': await generateImage(client, message); break;
        //case 'editar':
        //case 'editar-ia':
        //case 'edit':
        //case 'img-ia': await generateImageAI(client, message); break;
        case 'voz': await processVoiceCommand(client, message); break;
        case 'tagall': await executeTagAll(client, message); break;
        case 'tiktok':
        case 'tk': await processTikTokCommand(client, message); break;
        case 'yt': await processYouTubeCommand(client, message); break;
        case 'sts':
        case 'sta':
        case 'stickersonido': await processStickerSonidoCommand(client, message); break;
        case 's':
        case 'st':
        case 'sticker': await processStickerCommand(client, message); break;
        case 'reg': await comandoReg(parsed, message, client); break;
        case 'perfil': await comandoPerfil(message, client); break;
        case 'status':
        case 'diagnostico': await showStatus(client, message); break;
        case 'cerrargrupo':
        case 'abrirgrupo':
        case 'excluirgrupo':
        case 'incluirgrupo':
        case 'listarexcluidos':
        case 'estadohorario': await gestionarHorario(parsed, message, client); break;
        case 'bot':
        case 'activar':
        case 'desactivar':
        case 'activar-grupo':
        case 'desactivar-grupo':
        case 'usuarios':
        case 'grupos':
        case 'acceso': await gestionarAcceso(parsed, message, client); break;
        case 'contexto':
    await client.sendText(
        message.from,
        'Espera, pediste contexto? Te la meto sin pretexto, así no estés dispuesto, pero tal vez alguna vez te lo has propuesto, y te seré honesto te haré el favor y te lo presto, tan fuerte que tal vez me den arresto, ya no aguantas ni el sexto, así que lo dejamos pospuesto,'
    );
    break;
        default:
            if (parsed.prefix === '#') return;
            await client.sendText(message.from, error(
                `Comando "*${parsed.command}*" no reconocido.\n` +
                `Escribe *${parsed.prefix}menu* para ver los comandos disponibles.`
            ));
    }
}

async function routeCommand(parsed, message, client) {

    if (PROFILE_REQUIRED_COMMANDS.has(parsed.command)) {
        const userId = message.author || message.from;
        const usuario = await getUserById(userId);

        if (!usuario?.nombre || !usuario?.alias) {
            await client.sendText(
                message.from,
                '📝 Para usar este comando primero completa tu perfil con *#reg* en el chat'
            );
            return;
        }
    }
    
    if (HEAVY_COMMANDS.has(parsed.command)) {
        const userId = message.author || message.from;
        const gate = tryAcquireHeavy(userId);
        if (!gate.ok) {
            const aviso = gate.reason === 'cooldown'
                ? `⏳ espera *${Math.ceil((gate.retryAfterMs || 0) / 1000)}s* para volver a usar este comando multimedia.`
                : '⛔ el bot está procesando otros archivos multimedia en este momento. Inténtalo en unos segundos.';
            await client.sendText(message.from, aviso);
            return;
        }
        try { await dispatchCommand(parsed, message, client); }
        finally { gate.release(); }
        return;
    }
    await dispatchCommand(parsed, message, client);
}

module.exports = { routeCommand };
