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
const SESSION_ID = window.SESSION_ID;
if (!SESSION_ID) {
    throw new Error('Identifiant de session Duel manquant.');
}
let currentState = null;
let answerInFlight = false;
let sameSongAnswerInFlight = false;
let sameSongMissInFlight = false;
let roundLocked = false;
let sameSongStarted = false;
let sameSongStarting = false;
let sameSongUnansweredPhrases = 0;
let sameSongHasResponse = false;
let stopSameSongSpeech = () => { };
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
    const previousState = currentState;
    if (s.status !== 'answering' || (currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'answering') {
        roundLocked = false;
    }
    if ((previousState === null || previousState === void 0 ? void 0 : previousState.status) === 'same-song' &&
        (s.status !== 'same-song' || previousState.currentPlayer !== s.currentPlayer)) {
        sameSongStarted = false;
        sameSongStarting = false;
        sameSongUnansweredPhrases = 0;
        sameSongHasResponse = false;
        stopSameSongSpeech();
        const input = document.getElementById('same-song-input');
        if (input)
            input.value = '';
        const audio = document.getElementById('audio-player-same-song');
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
    }
    currentState = s;
    const banner = document.getElementById('turn-text');
    const scores = document.getElementById('turn-scores');
    const answerDiv = document.getElementById('turn-answer');
    if (!banner || !scores || !answerDiv)
        return;
    const maestroName = document.getElementById('maestro-name');
    const maestroScore = document.getElementById('maestro-score');
    const challengerName = document.getElementById('challenger-name');
    const challengerScore = document.getElementById('challenger-score');
    if (maestroName)
        maestroName.textContent = s.maestroName;
    if (maestroScore)
        maestroScore.textContent = String(s.joueur1Score);
    if (challengerName)
        challengerName.textContent = s.challengerName;
    if (challengerScore)
        challengerScore.textContent = String(s.joueur2Score);
    const sameSongPhase = s.status === 'same-song' || !!s.sameSongWinner;
    const sameSongDetails = document.getElementById('same-song-details');
    const sameSongSelection = document.getElementById('selection-same-song');
    const sameSongControls = document.getElementById('same-song-controls');
    const sameSongInput = document.getElementById('same-song-input');
    const sameSongVoice = document.getElementById('same-song-voice');
    const sameSongSubmit = document.getElementById('same-song-submit');
    const startSameSongButton = document.getElementById('start-same-song');
    const sameSongProgress = document.getElementById('same-song-progress');
    const pointsGrid = document.getElementById('points-grid');
    const turnLevels = document.getElementById('turn-levels');
    if (sameSongPhase) {
        if (sameSongDetails) {
            sameSongDetails.style.display = 'block';
            sameSongDetails.classList.remove('hidden-element');
            sameSongDetails.classList.add('visible');
        }
        if (sameSongSelection)
            sameSongSelection.style.display = 'block';
        if (sameSongControls)
            sameSongControls.style.display = 'block';
        if (pointsGrid)
            pointsGrid.style.display = 'none';
        if (turnLevels)
            turnLevels.style.display = 'none';
        if (startSameSongButton) {
            startSameSongButton.hidden = s.status !== 'same-song';
            startSameSongButton.disabled = s.status !== 'same-song' || sameSongStarting;
        }
        if (sameSongInput)
            sameSongInput.disabled = s.status !== 'same-song' || !sameSongStarted;
        if (sameSongVoice)
            sameSongVoice.disabled = s.status !== 'same-song' || !sameSongStarted;
        if (sameSongSubmit)
            sameSongSubmit.disabled = s.status !== 'same-song' || !sameSongStarted;
        if (sameSongProgress) {
            sameSongProgress.textContent = s.status === 'same-song'
                ? `Mot ${s.sameSongWordIndex + 1} sur ${s.sameSongWordCount} — ${playerName(s, s.currentPlayer)}`
                : 'Même chanson terminée';
        }
    }
    else {
        if (sameSongControls)
            sameSongControls.style.display = 'none';
        if (pointsGrid)
            pointsGrid.style.display = '';
        if (turnLevels)
            turnLevels.style.display = '';
        if (startSameSongButton)
            startSameSongButton.disabled = true;
    }
    if (s.status === 'finished' && pointsGrid)
        pointsGrid.style.display = 'none';
    if (s.status === 'finished') {
        const winner = s.sameSongWinner
            ? playerName(s, s.sameSongWinner)
            : (s.joueur1Score === s.joueur2Score ? 'Égalité !'
                : (s.joueur1Score > s.joueur2Score ? s.maestroName : s.challengerName));
        banner.textContent = `Duel terminé ! Gagnant : ${winner}` +
            (s.savedDuelId ? ` (partie sauvegardée #${s.savedDuelId})` : '');
        answerDiv.style.display = 'none';
    }
    else if (s.status === 'choosing') {
        banner.textContent = `Tour ${s.turnIndex + 1} / 4 — ${playerName(s, s.currentPlayer)} : choisissez un palier`;
        answerDiv.style.display = 'none';
    }
    else if (s.status === 'answering') {
        banner.textContent = `Tour ${s.turnIndex + 1} / 4 — ${playerName(s, s.currentPlayer)} joue pour ${s.pendingLevel} pts`;
        answerDiv.style.display = 'block';
    }
    else {
        banner.textContent = `Même chanson — ${playerName(s, s.currentPlayer)} joue : un mot juste = 1 point`;
        answerDiv.style.display = 'none';
    }
    document.querySelectorAll('#turn-levels button').forEach(btn => {
        const lvl = btn.dataset.level;
        const button = btn;
        button.hidden = s.status === 'same-song' || s.status === 'finished' ||
            (!!s.usedLevels[lvl] && !(s.status === 'answering' && Number(lvl) === s.pendingLevel));
        button.disabled = s.status !== 'choosing' || !!s.usedLevels[lvl];
    });
    document.querySelectorAll('.level-wrapper[data-level]').forEach(wrapper => {
        const level = Number(wrapper.dataset.level);
        const isCurrent = s.status === 'answering' && level === s.pendingLevel;
        wrapper.hidden = !!s.usedLevels[String(level)] && !isCurrent;
        wrapper.classList.toggle('is-current', isCurrent);
        wrapper.querySelectorAll('.btn-select, .btn-preview, .start-lyrics-button').forEach(button => {
            button.disabled = !isCurrent || roundLocked;
        });
    });
}
function startSameSong() {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        if (sameSongStarting || (currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'same-song')
            return;
        const songFileName = window.SAME_SONG_FILE;
        const audio = document.getElementById('audio-player-same-song');
        if (!songFileName || !audio || !window.initLyrics) {
            showNotification("Fichier audio ou paroles introuvables pour la même chanson.", 'error');
            return;
        }
        audio.pause();
        audio.currentTime = 0;
        if (!sameSongStarted) {
            sameSongUnansweredPhrases = 0;
            sameSongHasResponse = false;
        }
        sameSongStarting = true;
        const handlePlay = () => {
            var _a;
            if ((currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'same-song')
                return;
            sameSongStarted = true;
            sameSongStarting = false;
            renderState(currentState);
            (_a = document.getElementById('same-song-input')) === null || _a === void 0 ? void 0 : _a.focus();
        };
        audio.addEventListener('play', handlePlay, { once: true });
        try {
            const started = yield window.initLyrics(songFileName, 'same-song', 'lyrics-text-same-song', sameSongPhraseCompleted);
            const state = currentState;
            if (!started || !state || state.status !== 'same-song') {
                audio.removeEventListener('play', handlePlay);
                sameSongStarting = false;
                if (state)
                    renderState(state);
                return;
            }
            sameSongStarted = true;
            sameSongStarting = false;
            renderState(state);
            (_a = document.getElementById('same-song-input')) === null || _a === void 0 ? void 0 : _a.focus();
        }
        catch (error) {
            audio.removeEventListener('play', handlePlay);
            sameSongStarting = false;
            console.error("Erreur lors du démarrage de la même chanson :", error);
            showNotification("Impossible de démarrer la même chanson.", 'error');
        }
    });
}
function sameSongPhraseCompleted() {
    if (!sameSongStarted || sameSongMissInFlight || (currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'same-song')
        return;
    if (sameSongAnswerInFlight || sameSongHasResponse) {
        sameSongHasResponse = false;
        sameSongUnansweredPhrases = 0;
        return;
    }
    sameSongUnansweredPhrases++;
    if (sameSongUnansweredPhrases >= 2)
        void missSameSongAttempt();
}
function missSameSongAttempt() {
    return __awaiter(this, void 0, void 0, function* () {
        if (sameSongMissInFlight || sameSongAnswerInFlight || (currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'same-song')
            return;
        sameSongMissInFlight = true;
        try {
            const response = yield fetch(`/api/duel/${SESSION_ID}/same-song/miss`, { method: 'POST' });
            if (!response.ok)
                throw new Error(yield response.text());
            const nextState = yield response.json();
            const feedback = document.getElementById('same-song-feedback');
            if (feedback) {
                feedback.textContent = nextState.status === 'finished'
                    ? 'Aucune réponse après deux phrases : la même chanson est terminée.'
                    : 'Aucune réponse après deux phrases : l’autre joueur prend le relais.';
                feedback.className = 'answer-feedback is-wrong';
            }
            renderState(nextState);
        }
        catch (error) {
            console.error("Erreur lors de l'arrêt de l'essai de la même chanson :", error);
            showNotification("Impossible d'arrêter l'essai de la même chanson.", 'error');
        }
        finally {
            sameSongMissInFlight = false;
        }
    });
}
function submitSameSongWord() {
    return __awaiter(this, void 0, void 0, function* () {
        const input = document.getElementById('same-song-input');
        const feedback = document.getElementById('same-song-feedback');
        const submit = document.getElementById('same-song-submit');
        if (sameSongAnswerInFlight || (currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'same-song' || !sameSongStarted ||
            !input || !feedback || !submit || submit.disabled)
            return;
        if (!input.value.trim()) {
            showNotification('Saisissez ou chantez le mot attendu.', 'warning');
            return;
        }
        sameSongAnswerInFlight = true;
        submit.disabled = true;
        try {
            const response = yield fetch(`/api/duel/${SESSION_ID}/same-song/answer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ word: input.value }),
            });
            if (!response.ok) {
                const message = yield response.text();
                showNotification(message, 'error');
                throw new Error(message);
            }
            const result = yield response.json();
            input.value = '';
            sameSongHasResponse = false;
            const messages = [];
            if (result.correctWords > 0) {
                sameSongUnansweredPhrases = 0;
                messages.push(`${result.correctWords} mot${result.correctWords > 1 ? 's' : ''} correct${result.correctWords > 1 ? 's' : ''} : +${result.correctWords} point${result.correctWords > 1 ? 's' : ''}.`);
            }
            if (result.fault)
                messages.push(`Erreur : le mot attendu était « ${result.expected} ».`);
            feedback.textContent = messages.join(' ');
            feedback.className = `answer-feedback ${result.fault ? 'is-wrong' : 'is-right'}`;
            renderState(result.session);
        }
        catch (error) {
            console.error("Erreur lors de la validation de la même chanson :", error);
        }
        finally {
            sameSongAnswerInFlight = false;
            if (submit && (currentState === null || currentState === void 0 ? void 0 : currentState.status) === 'same-song' && sameSongStarted)
                submit.disabled = false;
        }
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
// Chargement initial
document.addEventListener('DOMContentLoaded', () => {
    var _a, _b, _c;
    const input = document.getElementById('same-song-input');
    const voice = document.getElementById('same-song-voice');
    const submit = document.getElementById('same-song-submit');
    const feedback = document.getElementById('same-song-feedback');
    if (input && voice && submit && feedback && window.setupSpeechInput) {
        stopSameSongSpeech = window.setupSpeechInput(input, voice, feedback, submit);
        input.addEventListener('input', () => {
            sameSongHasResponse = !!input.value.trim();
        });
    }
    (_a = document.getElementById('start-same-song')) === null || _a === void 0 ? void 0 : _a.addEventListener('click', () => { void startSameSong(); });
    (_b = document.getElementById('same-song-submit')) === null || _b === void 0 ? void 0 : _b.addEventListener('click', () => { void submitSameSongWord(); });
    (_c = document.getElementById('same-song-input')) === null || _c === void 0 ? void 0 : _c.addEventListener('keydown', event => {
        if (event.key === 'Enter')
            void submitSameSongWord();
    });
    // Les modules defer s'exécutent avant DOMContentLoaded, donc initLyrics est défini ici.
    const origInitLyrics = window.initLyrics;
    if (origInitLyrics) {
        window.initLyrics = (songFileName, points, targetId, onPhraseCompleted) => __awaiter(void 0, void 0, void 0, function* () {
            if (String(points) === 'same-song') {
                if ((currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'same-song') {
                    showNotification('La même chanson ne peut pas être lancée à ce moment.', 'warning');
                    return false;
                }
                return origInitLyrics(songFileName, points, targetId, onPhraseCompleted);
            }
            const level = parseInt(String(points).split('-')[0], 10);
            if ((currentState === null || currentState === void 0 ? void 0 : currentState.status) !== 'answering' || currentState.pendingLevel !== level) {
                showNotification(`Palier ${level} indisponible : ce n'est pas le moment de le jouer`, 'warning');
                return false;
            }
            if (roundLocked) {
                showNotification('Terminez les paroles manquantes avant de changer de musique.', 'warning');
                return false;
            }
            roundLocked = true;
            document.querySelectorAll('.level-wrapper .btn-select, .level-wrapper .btn-preview, .level-wrapper .start-lyrics-button')
                .forEach(button => { button.disabled = true; });
            return origInitLyrics(songFileName, points, targetId);
        });
    }
    api('state').then(renderState).catch(() => {
        const banner = document.getElementById('turn-text');
        if (banner)
            banner.textContent = 'Session introuvable';
    });
});
