import { dev } from '$app/environment';
import { firestoreAdmin } from '$lib/server/firebase.admin';
import type { PageServerLoad } from './$types';
import {
    getDemoTreeOrnaments,
    getUnlockedAdventDay,
    isValidOrnamentSkin,
    type TreeOrnament
} from '$lib/newyear/treeGeometry';

const TREE_COLLECTION = 'newyear_tree_2027';
const MAX_ORNAMENTS = 400;

function toIso(value: unknown): string | null {
    if (!value) return null;
    if (typeof value === 'string') return value;
    if (value instanceof Date) return value.toISOString();
    if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
        return (value as { toDate: () => Date }).toDate().toISOString();
    }
    return null;
}

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
    setHeaders({ 'Cache-Control': 'private, no-cache' });

    const forceDemo = dev && url.searchParams.get('demo') === '1';
    const forceEmpty = dev && url.searchParams.get('empty') === '1';
    const nowDay = getUnlockedAdventDay(new Date());

    if (forceDemo) {
        return {
            ornaments: getDemoTreeOrnaments(),
            unlockedSkins: [] as string[],
            claimedDays: [] as number[],
            caseTokens: 1,
            currentAdventDay: nowDay > 0 ? nowDay : 21,
            isDemo: true
        };
    }

    let ornaments: TreeOrnament[] = [];
    let unlockedSkins: string[] = [];
    let claimedDays: number[] = [];
    let caseTokens = 1; // 1 стартовый кейс бесплатно каждому зарегистрированному пользователю

    try {
        const snap = await firestoreAdmin
            .collection(TREE_COLLECTION)
            .orderBy('updatedAt', 'desc')
            .limit(MAX_ORNAMENTS)
            .get();

        ornaments = snap.docs.map((doc) => {
            const d = doc.data() || {};
            const skin =
                typeof d.skin === 'string' && isValidOrnamentSkin(d.skin)
                    ? d.skin
                    : 'ball_ruby';
            return {
                uid: typeof d.uid === 'string' && d.uid ? d.uid : doc.id,
                username: typeof d.username === 'string' && d.username ? d.username : 'Protogen',
                avatar_url: typeof d.avatar_url === 'string' ? d.avatar_url : '',
                equipped_frame: typeof d.equipped_frame === 'string' ? d.equipped_frame : '',
                skin,
                x: typeof d.x === 'number' && Number.isFinite(d.x) ? d.x : 50,
                y: typeof d.y === 'number' && Number.isFinite(d.y) ? d.y : 50,
                wish: typeof d.wish === 'string' ? d.wish : '',
                createdAt: toIso(d.createdAt),
                updatedAt: toIso(d.updatedAt)
            } satisfies TreeOrnament;
        });

        if (locals.user?.uid) {
            const adventSnap = await firestoreAdmin
                .collection('advent_2026')
                .doc(locals.user.uid)
                .get();
            if (adventSnap.exists) {
                const ad = adventSnap.data() || {};
                if (Array.isArray(ad.unlocked_skins)) {
                    unlockedSkins = ad.unlocked_skins.filter(
                        (s: unknown): s is string => typeof s === 'string'
                    );
                }
                if (Array.isArray(ad.claimed_days)) {
                    claimedDays = ad.claimed_days.filter(
                        (d: unknown): d is number => typeof d === 'number'
                    );
                }
                const storedTokens =
                    typeof ad.case_tokens === 'number' && Number.isFinite(ad.case_tokens)
                        ? Math.max(0, Math.floor(ad.case_tokens))
                        : 0;
                caseTokens = ad.starter_granted === true ? storedTokens : storedTokens + 1;
            }
        }
    } catch (err) {
        console.error('[newyear/+page.server] Failed to load ornaments:', err);
    }

    if (dev && !forceEmpty && ornaments.length === 0) {
        return {
            ornaments: getDemoTreeOrnaments(),
            unlockedSkins,
            claimedDays,
            caseTokens,
            currentAdventDay: nowDay > 0 ? nowDay : 21,
            isDemo: true
        };
    }

    return {
        ornaments,
        unlockedSkins,
        claimedDays,
        caseTokens,
        currentAdventDay: nowDay,
        isDemo: false
    };
};
