import { useCallback, useEffect, useRef, useState } from 'react';
import useAuthStore from '../store/useAuthStore';

const OPEN_DELAY_MS = 150;
const CLOSE_DELAY_MS = 300;

const OPEN_MENU_SELECTOR = '[aria-haspopup][aria-expanded="true"]';

const readPinned = (storageKey: string): boolean => {
    try {
        return localStorage.getItem(storageKey) === 'true';
    } catch {
        return false;
    }
};

// Every page renders its own layout, so a hover-opened sidebar must survive the remount of a navigation.
let wasOpenBeforeRemount = false;

/**
 * Desktop sidebar: a narrow rail that opens over the page on hover or keyboard focus,
 * or stays open when pinned. The pin is remembered per user and workspace in this browser.
 */
export const useSidebarPanel = () => {
    const user = useAuthStore((state) => state.user);
    const storageKey = `seeakk.sidebarPinned.${user?.id || 'guest'}.${user?.workspaceId || 'default'}`;
    const [isPinned, setIsPinned] = useState(() => readPinned(storageKey));
    const [isPeeking, setIsPeeking] = useState(wasOpenBeforeRemount);
    const panelRef = useRef<HTMLElement>(null);
    const timerRef = useRef<number | undefined>(undefined);

    useEffect(() => setIsPinned(readPinned(storageKey)), [storageKey]);

    const setPeeking = useCallback((next: boolean) => {
        window.clearTimeout(timerRef.current);
        wasOpenBeforeRemount = next;
        setIsPeeking(next);
    }, []);

    const closeSoon = useCallback(() => {
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            const panel = panelRef.current;
            const isInUse =
                panel?.matches(':hover') ||
                panel?.querySelector(':focus-visible') ||
                panel?.querySelector(OPEN_MENU_SELECTOR);
            if (isInUse) closeSoon();
            else setPeeking(false);
        }, CLOSE_DELAY_MS);
    }, [setPeeking]);

    const togglePinned = useCallback(() => {
        const next = !isPinned;
        setIsPinned(next);
        try {
            localStorage.setItem(storageKey, String(next));
        } catch {
            // Storage may be blocked; the choice then lasts until the page is reloaded.
        }
        // After unpinning, the panel closes once the mouse and the focus have left it.
        setPeeking(!next);
        if (!next) closeSoon();
    }, [closeSoon, isPinned, setPeeking, storageKey]);

    // DOM listeners: React events would also arrive from the menus and dialogs portalled out of the sidebar.
    useEffect(() => {
        const panel = panelRef.current;
        if (!panel) return undefined;

        const handleEnter = (event: PointerEvent) => {
            if (event.pointerType === 'touch') return;
            window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setPeeking(true), OPEN_DELAY_MS);
        };
        const handleFocusIn = (event: FocusEvent) => {
            if ((event.target as HTMLElement).matches(':focus-visible')) setPeeking(true);
        };

        panel.addEventListener('pointerenter', handleEnter);
        panel.addEventListener('pointerleave', closeSoon);
        panel.addEventListener('focusin', handleFocusIn);
        panel.addEventListener('focusout', closeSoon);
        if (wasOpenBeforeRemount) closeSoon();

        return () => {
            window.clearTimeout(timerRef.current);
            panel.removeEventListener('pointerenter', handleEnter);
            panel.removeEventListener('pointerleave', closeSoon);
            panel.removeEventListener('focusin', handleFocusIn);
            panel.removeEventListener('focusout', closeSoon);
        };
    }, [closeSoon, setPeeking]);

    useEffect(() => {
        if (!isPeeking || isPinned) return undefined;
        const handleKeyDown = (event: KeyboardEvent) => {
            // Escape first closes a menu opened from the sidebar, which handles the key itself.
            if (event.key === 'Escape' && !panelRef.current?.querySelector(OPEN_MENU_SELECTOR)) setPeeking(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPeeking, isPinned, setPeeking]);

    const openPanel = useCallback(() => setPeeking(true), [setPeeking]);

    return { panelRef, isPinned, isOpen: isPinned || isPeeking, togglePinned, openPanel };
};
