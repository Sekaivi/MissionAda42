/**
 * Formate un nombre de secondes en chaîne de caractères "MM:SS".
 * Gère les cas limites (nombres négatifs, NaN).
 *
 * @param seconds - Le temps en secondes (ex: 125)
 * @returns Une chaîne formatée (ex: "02:05")
 */
export const formatTime = (seconds: number): string => {
    if (isNaN(seconds) || seconds < 0) {
        return '00:00';
    }

    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};
