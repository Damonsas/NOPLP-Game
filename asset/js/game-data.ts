import { showNotification } from './gamenotification.js';

export const DUEL_POINT_LEVELS = [50, 40, 30, 20, 10] as const;
type DuelPointLevel = `${typeof DUEL_POINT_LEVELS[number]}`;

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
    points: Record<DuelPointLevel, PointCategory>;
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

export function loadDuelsFromStorage(): void {
    if (typeof localStorage === 'undefined') return;

    const duels = localStorage.getItem('duels');
    if (!duels) return;

    try {
        preparedDuels = JSON.parse(duels) as Duel[];
    } catch (error) {
        showNotification('Erreur lors du chargement des duels', 'error');
        console.error(error);
    }
}

export async function addDuel(duelData: Duel): Promise<void> {
    preparedDuels.push(duelData);
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('duels', JSON.stringify(preparedDuels));
    }
}

export async function getLyricsList(): Promise<string[]> {
    const response = await fetch('/api/lyrics-list');
    if (!response.ok) {
        throw new Error('Impossible de charger la liste des paroles.');
    }
    return response.json() as Promise<string[]>;
}
