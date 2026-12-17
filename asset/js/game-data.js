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
export const DUEL_POINT_LEVELS = [50, 40, 30, 20, 10];
export let preparedDuels = [];
export function loadDuelsFromStorage() {
    if (typeof localStorage === 'undefined')
        return;
    const duels = localStorage.getItem('duels');
    if (!duels)
        return;
    try {
        preparedDuels = JSON.parse(duels);
    }
    catch (error) {
        showNotification('Erreur lors du chargement des duels', 'error');
        console.error(error);
    }
}
export function addDuel(duelData) {
    return __awaiter(this, void 0, void 0, function* () {
        preparedDuels.push(duelData);
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('duels', JSON.stringify(preparedDuels));
        }
    });
}
export function getLyricsList() {
    return __awaiter(this, void 0, void 0, function* () {
        const response = yield fetch('/api/lyrics-list');
        if (!response.ok) {
            throw new Error('Impossible de charger la liste des paroles.');
        }
        return response.json();
    });
}
