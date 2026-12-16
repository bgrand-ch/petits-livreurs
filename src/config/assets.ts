/** URL of a file of `assets/`, wherever the game is served (site root in dev, sub-folder on GitHub Pages). */
export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL}${path}`;
