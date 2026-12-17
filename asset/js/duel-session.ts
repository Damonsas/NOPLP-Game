import { showNotification } from './gamenotification.js';

const SESSION_ID = window.SESSION_ID;
if (!SESSION_ID) {
    throw new Error('Identifiant de session Duel manquant.');
}

interface SessionState {
    id: string;
    maestroName: string;
    challengerName: string;
    joueur1Score: number;
    joueur2Score: number;
    currentPlayer: number;
    status: 'choosing' | 'answering' | 'same-song' | 'finished';
    pendingLevel: number;
    usedLevels: Record<string, boolean>;
    turnIndex: number;
    savedDuelId?: number;
    sameSongFirstPlayer?: number;
    sameSongWordIndex: number;
    sameSongWordCount: number;
    sameSongWinner?: number;
}

interface SameSongAnswerResponse {
    session: SessionState;
    correctWords: number;
    fault: boolean;
    expected: string;
}

let currentState: SessionState | null = null;
let answerInFlight = false;
let sameSongAnswerInFlight = false;
let sameSongMissInFlight = false;
let roundLocked = false;
let sameSongStarted = false;
let sameSongStarting = false;
let sameSongUnansweredPhrases = 0;
let sameSongHasResponse = false;
let stopSameSongSpeech = () => {};

async function api(path: string, body?: object): Promise<SessionState> {
    const r = await fetch(`/api/duel/${SESSION_ID}/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    if (!r.ok) {
        showNotification(text, 'error');
        throw new Error(text);
    }
    return JSON.parse(text) as SessionState;
}

function playerName(s: SessionState, p: number): string {
    return p === 1 ? s.maestroName : s.challengerName;
}

function renderState(s: SessionState): void {
    const previousState = currentState;
    if (s.status !== 'answering' || currentState?.status !== 'answering') {
        roundLocked = false;
    }
    if (previousState?.status === 'same-song' &&
        (s.status !== 'same-song' || previousState.currentPlayer !== s.currentPlayer)) {
        sameSongStarted = false;
        sameSongStarting = false;
        sameSongUnansweredPhrases = 0;
        sameSongHasResponse = false;
        stopSameSongSpeech();
        const input = document.getElementById('same-song-input') as HTMLInputElement | null;
        if (input) input.value = '';
        const audio = document.getElementById('audio-player-same-song') as HTMLAudioElement | null;
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
    }
    currentState = s;
    const banner = document.getElementById('turn-text');
    const scores = document.getElementById('turn-scores');
    const answerDiv = document.getElementById('turn-answer');
    if (!banner || !scores || !answerDiv) return;

    const maestroName = document.getElementById('maestro-name');
    const maestroScore = document.getElementById('maestro-score');
    const challengerName = document.getElementById('challenger-name');
    const challengerScore = document.getElementById('challenger-score');
    if (maestroName) maestroName.textContent = s.maestroName;
    if (maestroScore) maestroScore.textContent = String(s.joueur1Score);
    if (challengerName) challengerName.textContent = s.challengerName;
    if (challengerScore) challengerScore.textContent = String(s.joueur2Score);

    const sameSongPhase = s.status === 'same-song' || !!s.sameSongWinner;
    const sameSongDetails = document.getElementById('same-song-details');
    const sameSongSelection = document.getElementById('selection-same-song');
    const sameSongControls = document.getElementById('same-song-controls');
    const sameSongInput = document.getElementById('same-song-input') as HTMLInputElement | null;
    const sameSongVoice = document.getElementById('same-song-voice') as HTMLButtonElement | null;
    const sameSongSubmit = document.getElementById('same-song-submit') as HTMLButtonElement | null;
    const startSameSongButton = document.getElementById('start-same-song') as HTMLButtonElement | null;
    const sameSongProgress = document.getElementById('same-song-progress');
    const pointsGrid = document.getElementById('points-grid');
    const turnLevels = document.getElementById('turn-levels');

    if (sameSongPhase) {
        if (sameSongDetails) {
            sameSongDetails.style.display = 'block';
            sameSongDetails.classList.remove('hidden-element');
            sameSongDetails.classList.add('visible');
        }
        if (sameSongSelection) sameSongSelection.style.display = 'block';
        if (sameSongControls) sameSongControls.style.display = 'block';
        if (pointsGrid) pointsGrid.style.display = 'none';
        if (turnLevels) turnLevels.style.display = 'none';
        if (startSameSongButton) {
            startSameSongButton.hidden = s.status !== 'same-song';
            startSameSongButton.disabled = s.status !== 'same-song' || sameSongStarting;
        }
        if (sameSongInput) sameSongInput.disabled = s.status !== 'same-song' || !sameSongStarted;
        if (sameSongVoice) sameSongVoice.disabled = s.status !== 'same-song' || !sameSongStarted;
        if (sameSongSubmit) sameSongSubmit.disabled = s.status !== 'same-song' || !sameSongStarted;
        if (sameSongProgress) {
            sameSongProgress.textContent = s.status === 'same-song'
                ? `Mot ${s.sameSongWordIndex + 1} sur ${s.sameSongWordCount} — ${playerName(s, s.currentPlayer)}`
                : 'Même chanson terminée';
        }
    } else {
        if (sameSongControls) sameSongControls.style.display = 'none';
        if (pointsGrid) pointsGrid.style.display = '';
        if (turnLevels) turnLevels.style.display = '';
        if (startSameSongButton) startSameSongButton.disabled = true;
    }
    if (s.status === 'finished' && pointsGrid) pointsGrid.style.display = 'none';

    if (s.status === 'finished') {
        const winner = s.sameSongWinner
            ? playerName(s, s.sameSongWinner)
            : (s.joueur1Score === s.joueur2Score ? 'Égalité !'
                : (s.joueur1Score > s.joueur2Score ? s.maestroName : s.challengerName));
        banner.textContent = `Duel terminé ! Gagnant : ${winner}` +
            (s.savedDuelId ? ` (partie sauvegardée #${s.savedDuelId})` : '');
        answerDiv.style.display = 'none';
    } else if (s.status === 'choosing') {
        banner.textContent = `Tour ${s.turnIndex + 1} / 4 — ${playerName(s, s.currentPlayer)} : choisissez un palier`;
        answerDiv.style.display = 'none';
    } else if (s.status === 'answering') {
        banner.textContent = `Tour ${s.turnIndex + 1} / 4 — ${playerName(s, s.currentPlayer)} joue pour ${s.pendingLevel} pts`;
        answerDiv.style.display = 'block';
    } else {
        banner.textContent = `Même chanson — ${playerName(s, s.currentPlayer)} joue : un mot juste = 1 point`;
        answerDiv.style.display = 'none';
    }

    document.querySelectorAll('#turn-levels button').forEach(btn => {
        const lvl = (btn as HTMLButtonElement).dataset.level!;
        const button = btn as HTMLButtonElement;
        button.hidden = s.status === 'same-song' || s.status === 'finished' ||
            (!!s.usedLevels[lvl] && !(s.status === 'answering' && Number(lvl) === s.pendingLevel));
        button.disabled = s.status !== 'choosing' || !!s.usedLevels[lvl];
    });

    document.querySelectorAll<HTMLElement>('.level-wrapper[data-level]').forEach(wrapper => {
        const level = Number(wrapper.dataset.level);
        const isCurrent = s.status === 'answering' && level === s.pendingLevel;
        wrapper.hidden = !!s.usedLevels[String(level)] && !isCurrent;
        wrapper.classList.toggle('is-current', isCurrent);
        wrapper.querySelectorAll<HTMLButtonElement>('.btn-select, .btn-preview, .start-lyrics-button').forEach(button => {
            button.disabled = !isCurrent || roundLocked;
        });
    });
}

async function startSameSong(): Promise<void> {
    if (sameSongStarting || currentState?.status !== 'same-song') return;
    const songFileName = window.SAME_SONG_FILE;
    const audio = document.getElementById('audio-player-same-song') as HTMLAudioElement | null;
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
        if (currentState?.status !== 'same-song') return;
        sameSongStarted = true;
        sameSongStarting = false;
        renderState(currentState);
        document.getElementById('same-song-input')?.focus();
    };
    audio.addEventListener('play', handlePlay, { once: true });

    try {
        const started = await window.initLyrics(songFileName, 'same-song', 'lyrics-text-same-song', sameSongPhraseCompleted);
        const state = currentState;
        if (!started || !state || state.status !== 'same-song') {
            audio.removeEventListener('play', handlePlay);
            sameSongStarting = false;
            if (state) renderState(state);
            return;
        }
        sameSongStarted = true;
        sameSongStarting = false;
        renderState(state);
        document.getElementById('same-song-input')?.focus();
    } catch (error) {
        audio.removeEventListener('play', handlePlay);
        sameSongStarting = false;
        console.error("Erreur lors du démarrage de la même chanson :", error);
        showNotification("Impossible de démarrer la même chanson.", 'error');
    }
}

function sameSongPhraseCompleted(): void {
    if (!sameSongStarted || sameSongMissInFlight || currentState?.status !== 'same-song') return;
    if (sameSongAnswerInFlight || sameSongHasResponse) {
        sameSongHasResponse = false;
        sameSongUnansweredPhrases = 0;
        return;
    }

    sameSongUnansweredPhrases++;
    if (sameSongUnansweredPhrases >= 2) void missSameSongAttempt();
}

async function missSameSongAttempt(): Promise<void> {
    if (sameSongMissInFlight || sameSongAnswerInFlight || currentState?.status !== 'same-song') return;
    sameSongMissInFlight = true;
    try {
        const response = await fetch(`/api/duel/${SESSION_ID}/same-song/miss`, { method: 'POST' });
        if (!response.ok) throw new Error(await response.text());

        const nextState = await response.json() as SessionState;
        const feedback = document.getElementById('same-song-feedback');
        if (feedback) {
            feedback.textContent = nextState.status === 'finished'
                ? 'Aucune réponse après deux phrases : la même chanson est terminée.'
                : 'Aucune réponse après deux phrases : l’autre joueur prend le relais.';
            feedback.className = 'answer-feedback is-wrong';
        }
        renderState(nextState);
    } catch (error) {
        console.error("Erreur lors de l'arrêt de l'essai de la même chanson :", error);
        showNotification("Impossible d'arrêter l'essai de la même chanson.", 'error');
    } finally {
        sameSongMissInFlight = false;
    }
}

async function submitSameSongWord(): Promise<void> {
    const input = document.getElementById('same-song-input') as HTMLInputElement | null;
    const feedback = document.getElementById('same-song-feedback');
    const submit = document.getElementById('same-song-submit') as HTMLButtonElement | null;
    if (sameSongAnswerInFlight || currentState?.status !== 'same-song' || !sameSongStarted ||
        !input || !feedback || !submit || submit.disabled) return;
    if (!input.value.trim()) {
        showNotification('Saisissez ou chantez le mot attendu.', 'warning');
        return;
    }

    sameSongAnswerInFlight = true;
    submit.disabled = true;
    try {
        const response = await fetch(`/api/duel/${SESSION_ID}/same-song/answer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ word: input.value }),
        });
        if (!response.ok) {
            const message = await response.text();
            showNotification(message, 'error');
            throw new Error(message);
        }

        const result = await response.json() as SameSongAnswerResponse;
        input.value = '';
        sameSongHasResponse = false;
        const messages: string[] = [];
        if (result.correctWords > 0) {
            sameSongUnansweredPhrases = 0;
            messages.push(`${result.correctWords} mot${result.correctWords > 1 ? 's' : ''} correct${result.correctWords > 1 ? 's' : ''} : +${result.correctWords} point${result.correctWords > 1 ? 's' : ''}.`);
        }
        if (result.fault) messages.push(`Erreur : le mot attendu était « ${result.expected} ».`);
        feedback.textContent = messages.join(' ');
        feedback.className = `answer-feedback ${result.fault ? 'is-wrong' : 'is-right'}`;
        renderState(result.session);
    } catch (error) {
        console.error("Erreur lors de la validation de la même chanson :", error);
    } finally {
        sameSongAnswerInFlight = false;
        if (submit && currentState?.status === 'same-song' && sameSongStarted) submit.disabled = false;
    }
}

async function nolpChooseLevel(level: number): Promise<void> {
    renderState(await api('choose', { level }));
}

async function nolpAnswer(correct: boolean): Promise<void> {
    if (answerInFlight) return;
    answerInFlight = true;
    try { renderState(await api('answer', { correct })); }
    finally { answerInFlight = false; }
}

window.nolpChooseLevel = nolpChooseLevel;
window.nolpAnswer = nolpAnswer;

// Branchement sur l'événement émis par gamedisplay.ts après validation d'une réponse
document.addEventListener('lyrics:answer', ((e: CustomEvent) => {
    nolpAnswer(!!e.detail.success);
}) as EventListener);

// Branchement des boutons de paliers
document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('#turn-levels button');
    if (btn) nolpChooseLevel(parseInt((btn as HTMLButtonElement).dataset.level!, 10));
});

// Chargement initial
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('same-song-input') as HTMLInputElement | null;
    const voice = document.getElementById('same-song-voice') as HTMLButtonElement | null;
    const submit = document.getElementById('same-song-submit') as HTMLButtonElement | null;
    const feedback = document.getElementById('same-song-feedback');
    if (input && voice && submit && feedback && window.setupSpeechInput) {
        stopSameSongSpeech = window.setupSpeechInput(input, voice, feedback, submit);
        input.addEventListener('input', () => {
            sameSongHasResponse = !!input.value.trim();
        });
    }
    document.getElementById('start-same-song')?.addEventListener('click', () => { void startSameSong(); });
    document.getElementById('same-song-submit')?.addEventListener('click', () => { void submitSameSongWord(); });
    document.getElementById('same-song-input')?.addEventListener('keydown', event => {
        if (event.key === 'Enter') void submitSameSongWord();
    });

    // Les modules defer s'exécutent avant DOMContentLoaded, donc initLyrics est défini ici.
    const origInitLyrics = window.initLyrics;
    if (origInitLyrics) {
        window.initLyrics = async (songFileName, points, targetId, onPhraseCompleted) => {
            if (String(points) === 'same-song') {
                if (currentState?.status !== 'same-song') {
                    showNotification('La même chanson ne peut pas être lancée à ce moment.', 'warning');
                    return false;
                }
                return origInitLyrics(songFileName, points, targetId, onPhraseCompleted);
            }

            const level = parseInt(String(points).split('-')[0], 10);
            if (currentState?.status !== 'answering' || currentState.pendingLevel !== level) {
                showNotification(`Palier ${level} indisponible : ce n'est pas le moment de le jouer`, 'warning');
                return false;
            }
            if (roundLocked) {
                showNotification('Terminez les paroles manquantes avant de changer de musique.', 'warning');
                return false;
            }
            roundLocked = true;
            document.querySelectorAll<HTMLButtonElement>('.level-wrapper .btn-select, .level-wrapper .btn-preview, .level-wrapper .start-lyrics-button')
                .forEach(button => { button.disabled = true; });
            return origInitLyrics(songFileName, points, targetId);
        };
    }
    api('state').then(renderState).catch(() => {
        const banner = document.getElementById('turn-text');
        if (banner) banner.textContent = 'Session introuvable';
    });
});
