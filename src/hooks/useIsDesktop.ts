'use client';

import { useEffect, useState } from 'react';

export function useIsDesktop(breakpoint = 768) {
    const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

    useEffect(() => {
        const mediaQuery = window.matchMedia(`(min-width: ${breakpoint}px)`);

        const update = () => setIsDesktop(mediaQuery.matches);
        update();

        mediaQuery.addEventListener('change', update);
        return () => mediaQuery.removeEventListener('change', update);
    }, [breakpoint]);

    return isDesktop;
}
