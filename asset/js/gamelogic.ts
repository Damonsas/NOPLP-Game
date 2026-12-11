import { showNotification } from './gamenotification.js';

export interface GameFormData {
    [key: string]: FormDataEntryValue;
}

export interface Song {
  title: string;
  artist: string;
  audioUrl?: string | null;
  lyricsFile?: string | null;
}

export interface PointCategory {
  theme: string;
  songs: [Song, Song];
}

export interface Duel {
  id: number;
  name: string;
  points: {
    '10': PointCategory;
    '20': PointCategory;
    '30': PointCategory;
    '40': PointCategory;
    '50': PointCategory;

  };
  sameSong: Song;
  createdAt: string;
  updatedAt?: string;
  mode?: 'solo' | 'duel';
}

export interface GameSession {
  id: number;
  duelId: number;
  currentLevel: string;
  selectedSongs: { [key: string]: number };
  team1Score: number;
  team2Score: number;
  startedAt: string;
  status: 'playing' | 'paused' | 'finished';
  currentSong?: Song;
  lyricsContent?: string;
  lyricsVisible: boolean;
}

export let preparedDuels: Duel[] = [];

/**
 * Charge les duels depuis le stockage local.
 * Assure la persistance des données.
 */
export function loadDuelsFromStorage(): void {
  if (typeof localStorage !== 'undefined') {
    const duels = localStorage.getItem('duels');
    if (duels) {
      try {
        preparedDuels = JSON.parse(duels);
      } catch (error) {
        showNotification('Erreur lors du chargement des duels', 'error');
        console.error(error);
      }
    }
  }
}



const SESSION_ID = (window as any).SESSION_ID as string;

interface SessionState {
    id: string;
    maestroName: string;
    challengerName: string;
    joueur1Score: number;
    joueur2Score: number;
    currentPlayer: number;
    status: 'choosing' | 'answering' | 'finished';
    pendingLevel: number;
    usedLevels: Record<string, boolean>;
    savedDuelId?: number;
}

let currentState: SessionState | null = null;
let answerInFlight = false;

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
    currentState = s;
    const banner = document.getElementById('turn-text');
    const scores = document.getElementById('turn-scores');
    const answerDiv = document.getElementById('turn-answer');
    const chooseLevel = (level: number) => post("choose", { level });
    const answer = (correct: boolean) => post("answer", { correct });
   if (!banner || !scores || !answerDiv) return;

    scores.textContent = `${s.maestroName} : ${s.joueur1Score} pts — ${s.challengerName} : ${s.joueur2Score} pts`;

    if (s.status === 'finished') {
        const winner = s.joueur1Score === s.joueur2Score ? 'Égalité !'
            : (s.joueur1Score > s.joueur2Score ? s.maestroName : s.challengerName);
        banner.textContent = `Duel terminé ! Gagnant : ${winner}` +
            (s.savedDuelId ? ` (partie sauvegardée #${s.savedDuelId})` : '');
        answerDiv.style.display = 'none';
    } else if (s.status === 'choosing') {
        banner.textContent = `Au tour de ${playerName(s, s.currentPlayer)} de choisir un palier`;
        answerDiv.style.display = 'none';
    } else {
        banner.textContent = `${playerName(s, s.currentPlayer)} joue pour ${s.pendingLevel} pts`;
        answerDiv.style.display = 'block';
    }

    document.querySelectorAll('#turn-levels button').forEach(btn => {
        const lvl = (btn as HTMLButtonElement).dataset.level!;
        (btn as HTMLButtonElement).disabled =
            s.status !== 'choosing' || !!s.usedLevels[lvl];
    });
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

(window as any).nolpChooseLevel = nolpChooseLevel;
(window as any).nolpAnswer = nolpAnswer;

// Branchement sur l'événement émis par gamedisplay.ts après validation d'une réponse
document.addEventListener('lyrics:answer', ((e: CustomEvent) => {
    nolpAnswer(!!e.detail.success);
}) as EventListener);

// Branchement des boutons de paliers
document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('#turn-levels button');
    if (btn) nolpChooseLevel(parseInt((btn as HTMLButtonElement).dataset.level!, 10));
});

// Verrou : on ne peut lancer une chanson que si c'est le bon palier en cours
const origInitLyrics = window.initLyrics;
if (origInitLyrics) {
    window.initLyrics = async (songFileName, points, targetId) => {
        const level = parseInt(String(points).split('-')[0], 10);
        if (currentState?.status !== 'answering' || currentState.pendingLevel !== level) {
            showNotification(`Palier ${level} indisponible : ce n'est pas le moment de le jouer`, 'warning');
            return;
        }
        return origInitLyrics(songFileName, points, targetId);
    };
}

// Chargement initial
document.addEventListener('DOMContentLoaded', () => {
    api('state').then(renderState).catch(() => {
        const banner = document.getElementById('turn-text');
        if (banner) banner.textContent = 'Session introuvable';
    });
});

async function post(path: string, body: object) {
  const r = await fetch(`/api/duel/${SESSION_ID}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json(); // l'état complet de la session
}



/**
 * Ajoute un nouveau duel au stockage local.
 * @param duelData Les données du duel à ajouter.
 */
export async function addDuel(duelData: Duel): Promise<void> {
  console.log("Ajout du duel", duelData);
  preparedDuels.push(duelData);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('duels', JSON.stringify(preparedDuels));
  }
}

/**
 * Récupère la liste des fichiers de paroles depuis le serveur Go.
 * @returns Une promesse qui résout avec un tableau de noms de fichiers.
 */
export async function getLyricsList(): Promise<string[]> {
    const response = await fetch('/api/lyrics-list');
    if (!response.ok) {
        throw new Error('Impossible de charger la liste des paroles.');
    }
    return response.json();
}