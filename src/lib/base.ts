/** Address of a file or page of this app, also where it is hosted in a subfolder (GitHub Pages). */
export const at = (path: string) => import.meta.env.BASE_URL.replace(/\/$/, "") + path;
/** GitHub Pages serves files only, so features that need our own server code are off there. */
export const STATIC_HOST = import.meta.env.BASE_URL !== "/";
