interface Window {
    SESSION_ID?: string;
    SAME_SONG_FILE?: string;
    initLyrics?: (
        songFileName: string,
        points: number | string,
        targetId: string,
        onPhraseCompleted?: () => void
    ) => Promise<boolean>;
    previewSong?: (title: string, artist: string, attributionTargetID: string) => Promise<void>;
    setupSpeechInput?: (
        input: HTMLInputElement,
        button: HTMLButtonElement,
        feedback: HTMLElement,
        submit: HTMLButtonElement
    ) => () => void;
    nolpChooseLevel?: (level: number) => Promise<void>;
    nolpAnswer?: (correct: boolean) => Promise<void>;
}

interface Document {
    playAudio: (filename: string) => void;
}
