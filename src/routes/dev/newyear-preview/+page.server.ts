import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
    // Строго dev-страница для визуальной проверки косметики на мок-профиле
    if (!dev) {
        throw error(404, 'Not found');
    }
    return {};
};
