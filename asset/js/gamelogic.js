var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { showNotification } from './gamenotification.js';
export let preparedDuels = [];
/**
 * Charge les duels depuis le stockage local.
 * Assure la persistance des données.
 */
export function loadDuelsFromStorage() {
    if (typeof localStorage !== 'undefined') {
        const duels = localStorage.getItem('duels');
        if (duels) {
            try {
                preparedDuels = JSON.parse(duels);
            }
            catch (error) {
                showNotification('Erreur lors du chargement des duels', 'error');
                console.error(error);
            }
        }
    }
}
const SESSION_ID = window.SESSION_ID;
let currentState = null;
let answerInFlight = false;
function api(path, body) {
    return __awaiter(this, void 0, void 0, function* () {
        const r = yield fetch(`/api/duel/${SESSION_ID}/${path}`, {
            method: body ? 'POST' : 'GET',
            headers: { 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
        });
        const text = yield r.text();
        if (!r.ok) {
            showNotification(text, 'error');
            throw new Error(text);
        }
        return JSON.parse(text);
    });
}
function playerName(s, p) {
    return p === 1 ? s.maestroName : s.challengerName;
}
function renderState(s) {
    currentState = s;
    const banner = document.getElementById('turn-text');
    const scores = document.getElementById('turn-scores');
    const answerDiv = document.getElementById('turn-answer');
    const chooseLevel = (level) => post("choose", { level });
    const answer = (correct) => post("answer", { correct });
    if (!banner || !scores || !answerDiv)
        return;
    scores.textContent = `${s.maestroName} : ${s.joueur1Score} pts — ${s.challengerName} : ${s.joueur2Score} pts`;
    if (s.status === 'finished') {
        const winner = s.joueur1Score === s.joueur2Score ? 'Égalité !'
            : (s.joueur1Score > s.joueur2Score ? s.maestroName : s.challengerName);
        banner.textContent = `Duel terminé ! Gagnant : ${winner}` +
            (s.savedDuelId ? ` (partie sauvegardée #${s.savedDuelId})` : '');
        answerDiv.style.display = 'none';
    }
    else if (s.status === 'choosing') {
        banner.textContent = `Au tour de ${playerName(s, s.currentPlayer)} de choisir un palier`;
        answerDiv.style.display = 'none';
    }
    else {
        banner.textContent = `${playerName(s, s.currentPlayer)} joue pour ${s.pendingLevel} pts`;
        answerDiv.style.display = 'block';
    }
    document.querySelectorAll('#turn-levels button').forEach(btn => {
        const lvl = btn.dataset.level;
        btn.disabled =
            s.status !== 'choosing' || !!s.usedLevels[lvl];
    });
}
function nolpChooseLevel(level) {
    return __awaiter(this, void 0, void 0, function* () {
        renderState(yield api('choose', { level }));
    });
}
function nolpAnswer(correct) {
    return __awaiter(this, void 0, void 0, function* () {
        if (answerInFlight)
            return;
        answerInFlight = true;
        try {
            renderState(yield api('answer', { correct }));
        }
        finally {
            answerInFlight = false;
        }
    });
}
window.nolpChooseLevel = nolpChooseLevel;
window.nolpAnswer = nolpAnswer;
// Branchement sur l'événement émis par gamedisplay.ts après validation d'une réponse
document.addEventListener('lyrics:answer', ((e) => {
    nolpAnswer(!!e.detail.success);
}));
// Branchement des boutons de paliers
document.addEventListener('click', (e) => {
    const btn = e.target.closest('#turn-levels button');
    if (btn)
        nolpChooseLevel(parseInt(btn.dataset.level, 10));
});
// Verrou : on ne peut lancer une chanson que si c'est le bon palier en cours
const origInitLyrics = window.initLyrics;
if (origInitLyrics) {
    window.initLyrics = (songFileName, points, targetId) => __awaiter(void 0, void 0, void 0, function* () {
        const level = parseInt(String(points).split('-')[0], 10);
        if ((currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'answering' || currentState.pendingLevel !== level) {
            showNotification(`Palier ${level} indisponible : ce n'est pas le moment de le jouer`, 'warning');
            return;
        }
        return origInitLyrics(songFileName, points, targetId);
    });
}
// Chargement initial
document.addEventListener('DOMContentLoaded', () => {
    api('state').then(renderState).catch(() => {
        const banner = document.getElementById('turn-text');
        if (banner)
            banner.textContent = 'Session introuvable';
    });
});
function post(path, body) {
    return __awaiter(this, void 0, void 0, function* () {
        const r = yield fetch(`/api/duel/${SESSION_ID}/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        if (!r.ok)
            throw new Error(yield r.text());
        return r.json(); // l'état complet de la session
    });
}
/**
 * Ajoute un nouveau duel au stockage local.
 * @param duelData Les données du duel à ajouter.
 */
export function addDuel(duelData) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log("Ajout du duel", duelData);
        preparedDuels.push(duelData);
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('duels', JSON.stringify(preparedDuels));
        }
    });
}
/**
 * Récupère la liste des fichiers de paroles depuis le serveur Go.
 * @returns Une promesse qui résout avec un tableau de noms de fichiers.
 */
export function getLyricsList() {
    return __awaiter(this, void 0, void 0, function* () {
        const response = yield fetch('/api/lyrics-list');
        if (!response.ok) {
            throw new Error('Impossible de charger la liste des paroles.');
        }
        return response.json();
    });
}
