export function getMusicAudioUrl(lyricsFile: string): string {
    const audioFile = lyricsFile.replace(/\.json$/i, '.mp3')
        .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return `/api/musiques/${encodeURIComponent(audioFile)}`;
}
