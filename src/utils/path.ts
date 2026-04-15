export const prefix = (path: string) => {
    const basePath = process.env.NEXT_PUBLIC_FRONT_BASE_URI || '';
    const safePath = path.startsWith('/') ? path : `/${path}`;
    return `${basePath}${safePath}`;
};
