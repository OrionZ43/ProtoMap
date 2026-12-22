<script lang="ts">
    import { page } from '$app/stores';
    import { fade, fly } from 'svelte/transition';
    import { t } from 'svelte-i18n';
    import { httpsCallable } from 'firebase/functions';
    import { doc, getDoc } from 'firebase/firestore';
    import { db, functions } from '$lib/firebase';
    import { userStore } from '$lib/stores';
    import { modal } from '$lib/stores/modalStore';
    import '$lib/newyear/pixelFont.css';
    import PixelTreeCanvas from '$lib/newyear/PixelTreeCanvas.svelte';
    import PixelUndergroundBackdrop from '$lib/newyear/PixelUndergroundBackdrop.svelte';
    import PixelAdventCalendar from '$lib/newyear/PixelAdventCalendar.svelte';
    import PixelCaseModal from '$lib/newyear/PixelCaseModal.svelte';
    import PixelOrnamentIcon from '$lib/newyear/PixelOrnamentIcon.svelte';
    import PixelUiIcon from '$lib/newyear/PixelUiIcon.svelte';
    import PixelMusicPlayer from '$lib/newyear/PixelMusicPlayer.svelte';
    import { portal } from '$lib/newyear/portal';
    import { playAdventOpen, playOrnamentHang } from '$lib/newyear/pixelSfx';
    import {
        ADVENT_SCHEDULE,
        ORNAMENT_BY_ID,
        ORNAMENT_CATALOG,
        RARITY_STYLE,
        WISH_MAX_LENGTH,
        pickRandomTreePoint,
        rollDemoOrnamentCase,
        type OrnamentRarity,
        type TreeOrnament,
        type TreeOrnamentSkin
    } from '$lib/newyear/treeGeometry';
    import type { PageData } from './$types';

    export let data: PageData;

    const LOCAL_DEMO_UID = 'demo_guest_you';

    let ornaments: TreeOrnament[] = [...data.ornaments];
    let unlockedSkins: string[] = [...data.unlockedSkins];
    let claimedDays: number[] = [...data.claimedDays];
    let caseTokens: number = data.caseTokens;
    let currentAdventDay: number = data.currentAdventDay;

    let selectedUid: string | null = null;
    let showLabels = true;
    let drawerOpen = false;
    let caseModalOpen = false;
    let searchQuery = '';

    // Режим украшения ветки
    let placingMode = false;
    let draftSkin: TreeOrnamentSkin = 'ball_ruby';
    let draftX = 50;
    let draftY = 48;
    let draftWish = '';
    let isSubmitting = false;
    let isRemoving = false;
    let isRollingCase = false;
    let claimingDay: number | null = null;
    let undergroundEl: HTMLElement | null = null;
    let syncedAdventUid: string | null = null;

    $: effectiveUid = $userStore.user?.uid ?? (data.isDemo ? LOCAL_DEMO_UID : null);
    $: isAdmin = Boolean($page.data.isAdmin);
    $: myOrnament = effectiveUid ? ornaments.find((o) => o.uid === effectiveUid) ?? null : null;

    // Если пользователь авторизовался на клиенте без перезагрузки SSR — подтягиваем его advent_2026/{uid}
    $: if (!data.isDemo && $userStore.user?.uid && $userStore.user.uid !== syncedAdventUid) {
        const targetUid = $userStore.user.uid;
        syncedAdventUid = targetUid;
        void syncAdventStateFromClient(targetUid);
    }

    async function syncAdventStateFromClient(uid: string) {
        try {
            const snap = await getDoc(doc(db, 'advent_2026', uid));
            if ($userStore.user?.uid !== uid) return;
            if (!snap.exists()) return;
            const ad = snap.data() || {};
            if (Array.isArray(ad.unlocked_skins)) {
                unlockedSkins = ad.unlocked_skins.filter((s: unknown): s is string => typeof s === 'string');
            }
            if (Array.isArray(ad.claimed_days)) {
                claimedDays = ad.claimed_days.filter((d: unknown): d is number => typeof d === 'number');
            }
            const storedTokens =
                typeof ad.case_tokens === 'number' && Number.isFinite(ad.case_tokens)
                    ? Math.max(0, Math.floor(ad.case_tokens))
                    : 0;
            caseTokens = ad.starter_granted === true ? storedTokens : storedTokens + 1;
        } catch {
            // Офлайн или нет доступа — оставляем серверные данные из +page.server.ts
        }
    }
    $: unlockedSet = new Set([
        ...unlockedSkins,
        ...(myOrnament ? [myOrnament.skin] : [])
    ]);
    $: availableAdventCount = ADVENT_SCHEDULE.filter(
        (d) => currentAdventDay > 0 && d.day <= currentAdventDay && !claimedDays.includes(d.day)
    ).length;

    $: filteredOrnaments = searchQuery.trim()
        ? ornaments.filter((o) => {
              const q = searchQuery.trim().toLowerCase();
              return (
                  o.username.toLowerCase().includes(q) ||
                  o.wish.toLowerCase().includes(q)
              );
          })
        : ornaments;

    function getAvatar(ornament: TreeOrnament): string {
        if (ornament.avatar_url) return ornament.avatar_url;
        const letter = (ornament.username?.[0] || 'P').toUpperCase();
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#13223b"/><text x="40" y="52" text-anchor="middle" fill="#facc15" font-family="monospace" font-size="38" font-weight="700">${letter}</text></svg>`;
        return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    }

    function requireVerifiedAuth(): boolean {
        if (!data.isDemo && !$userStore.user) {
            modal.info($t('newyear_tree.auth_needed_title'), $t('newyear_tree.auth_needed_body'));
            return false;
        }
        if (!data.isDemo && $userStore.user && !$userStore.user.emailVerified) {
            modal.warning($t('newyear_tree.verify_needed_title'), $t('newyear_tree.verify_needed_body'));
            return false;
        }
        return true;
    }

    function openCaseModal() {
        if (!requireVerifiedAuth()) return;
        drawerOpen = false;
        selectedUid = null;
        caseModalOpen = true;
    }

    function openEditor(forcedSkin?: TreeOrnamentSkin) {
        if (!requireVerifiedAuth()) return;

        // Если у игрока ещё нет ни одной открытой игрушки — сначала открываем кейс!
        if (!forcedSkin && unlockedSet.size === 0) {
            openCaseModal();
            return;
        }

        if (forcedSkin) {
            draftSkin = forcedSkin;
            if (myOrnament) {
                draftX = myOrnament.x;
                draftY = myOrnament.y;
                draftWish = myOrnament.wish;
            } else {
                const pt = pickRandomTreePoint(ornaments);
                draftX = pt.x;
                draftY = pt.y;
                draftWish = '';
            }
        } else if (myOrnament) {
            draftSkin = myOrnament.skin;
            draftX = myOrnament.x;
            draftY = myOrnament.y;
            draftWish = myOrnament.wish;
        } else {
            const firstOwned = ORNAMENT_CATALOG.find((m) => unlockedSet.has(m.id))?.id ?? 'ball_ruby';
            const pt = pickRandomTreePoint(ornaments);
            draftSkin = firstOwned;
            draftX = pt.x;
            draftY = pt.y;
            draftWish = '';
        }

        drawerOpen = false;
        selectedUid = null;
        placingMode = true;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function cancelEditor() {
        placingMode = false;
    }

    function pickRandomBranch() {
        const others = ornaments.filter((o) => o.uid !== effectiveUid);
        const pt = pickRandomTreePoint(others);
        draftX = pt.x;
        draftY = pt.y;
    }

    function handlePickPoint(event: CustomEvent<{ x: number; y: number }>) {
        draftX = event.detail.x;
        draftY = event.detail.y;
    }

    function focusOrnament(ornament: TreeOrnament) {
        placingMode = false;
        drawerOpen = false;
        selectedUid = ornament.uid;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function scrollToCalendar() {
        if (undergroundEl) {
            undergroundEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    function handleKeydown(event: KeyboardEvent) {
        if (event.key !== 'Escape') return;
        if (caseModalOpen) {
            caseModalOpen = false;
        } else if (drawerOpen) {
            drawerOpen = false;
        } else if (placingMode) {
            placingMode = false;
        } else if (selectedUid) {
            selectedUid = null;
        }
    }

    async function requestCaseRoll(): Promise<{
        skin: TreeOrnamentSkin;
        rarity: OrnamentRarity;
        isDuplicate: boolean;
        duplicateCredits: number;
    } | null> {
        if (isRollingCase) return null;

        if (data.isDemo) {
            if (caseTokens <= 0) return null;
            const rolled = rollDemoOrnamentCase(unlockedSkins);
            caseTokens = Math.max(0, caseTokens - 1);
            if (!unlockedSkins.includes(rolled.skin)) {
                unlockedSkins = [...unlockedSkins, rolled.skin];
            }
            return rolled;
        }

        if (!$userStore.user) return null;
        isRollingCase = true;
        try {
            const openCaseFn = httpsCallable<
                Record<string, never>,
                {
                    status: string;
                    skin: TreeOrnamentSkin;
                    rarity: OrnamentRarity;
                    isDuplicate: boolean;
                    duplicateCredits: number;
                    unlockedSkins: string[];
                    caseTokens: number;
                    newCredits: number | null;
                }
            >(functions, 'openOrnamentCase');

            const res = await openCaseFn({});
            unlockedSkins = res.data.unlockedSkins;
            caseTokens = res.data.caseTokens;
            if (res.data.newCredits !== null) {
                userStore.update((s) =>
                    s.user ? { ...s, user: { ...s.user, casino_credits: res.data.newCredits! } } : s
                );
            }
            return {
                skin: res.data.skin,
                rarity: res.data.rarity,
                isDuplicate: res.data.isDuplicate,
                duplicateCredits: res.data.duplicateCredits
            };
        } catch (err: unknown) {
            const msg =
                err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
                    ? err.message
                    : $t('newyear_tree.case.error');
            modal.error($t('ui.error'), msg);
            return null;
        } finally {
            isRollingCase = false;
        }
    }

    async function handleClaimAdventDay(event: CustomEvent<number>) {
        const day = event.detail;
        if (claimingDay !== null) return;
        if (!requireVerifiedAuth()) return;

        if (data.isDemo) {
            const entry = ADVENT_SCHEDULE.find((d) => d.day === day);
            if (!entry || claimedDays.includes(day)) return;
            claimedDays = [...claimedDays, day].sort((a, b) => a - b);
            if (entry.cases) caseTokens += entry.cases;
            if (entry.exclusiveSkin && !unlockedSkins.includes(entry.exclusiveSkin)) {
                unlockedSkins = [...unlockedSkins, entry.exclusiveSkin];
            }
            const parts: string[] = [];
            if (entry.exclusiveSkin) {
                parts.push($t(ORNAMENT_BY_ID[entry.exclusiveSkin]?.i18nKey ?? 'newyear_tree.skins.advent_comet'));
            }
            if (entry.cases) parts.push($t('newyear_tree.advent.reward_cases', { values: { count: entry.cases } }));
            if (entry.credits) parts.push(`+${entry.credits} PC`);
            if (entry.shards) parts.push($t('newyear_tree.advent.reward_shards', { values: { count: entry.shards } }));
            playAdventOpen();
            modal.success(`${day} декабря`, parts.join(' · '));
            return;
        }

        claimingDay = day;
        try {
            const claimFn = httpsCallable<
                { day: number },
                {
                    status: string;
                    day: number;
                    reward: { credits?: number; shards?: number; cases?: number; exclusiveSkin?: string };
                    claimedDays: number[];
                    unlockedSkins: string[];
                    caseTokens: number;
                    newCredits: number | null;
                    newShards: number | null;
                }
            >(functions, 'claimAdventDay');

            const res = await claimFn({ day });
            claimedDays = res.data.claimedDays;
            unlockedSkins = res.data.unlockedSkins;
            caseTokens = res.data.caseTokens;

            if (res.data.newCredits !== null || res.data.newShards !== null) {
                userStore.update((s) => {
                    if (!s.user) return s;
                    return {
                        ...s,
                        user: {
                            ...s.user,
                            ...(res.data.newCredits !== null ? { casino_credits: res.data.newCredits } : {}),
                            ...(res.data.newShards !== null ? { glitch_shards: res.data.newShards } : {})
                        }
                    };
                });
            }

            const r = res.data.reward;
            const parts: string[] = [];
            if (r.exclusiveSkin) {
                parts.push($t(ORNAMENT_BY_ID[r.exclusiveSkin]?.i18nKey ?? 'newyear_tree.skins.advent_comet'));
            }
            if (r.cases) parts.push($t('newyear_tree.advent.reward_cases', { values: { count: r.cases } }));
            if (r.credits) parts.push(`+${r.credits} PC`);
            if (r.shards) parts.push($t('newyear_tree.advent.reward_shards', { values: { count: r.shards } }));
            playAdventOpen();
            modal.success(`${day} декабря`, parts.join(' · '));
        } catch (err: unknown) {
            const msg =
                err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
                    ? err.message
                    : $t('newyear_tree.advent.claim_error');
            modal.error($t('ui.error'), msg);
        } finally {
            claimingDay = null;
        }
    }

    async function saveOrnament() {
        if (isSubmitting) return;

        if (data.isDemo) {
            const u = $userStore.user;
            const uid = u?.uid ?? LOCAL_DEMO_UID;
            const nowIso = new Date().toISOString();
            const demoSaved: TreeOrnament = {
                uid,
                username: u?.username ?? 'You',
                avatar_url: u?.avatar_url ?? '',
                equipped_frame: u?.equipped_frame ?? 'frame_pine_wreath',
                skin: draftSkin,
                x: draftX,
                y: draftY,
                wish: draftWish.trim().slice(0, WISH_MAX_LENGTH),
                createdAt: nowIso,
                updatedAt: nowIso
            };
            ornaments = [demoSaved, ...ornaments.filter((o) => o.uid !== uid)];
            placingMode = false;
            selectedUid = uid;
            playOrnamentHang();
            return;
        }

        if (!$userStore.user) return;
        isSubmitting = true;
        try {
            const placeFn = httpsCallable<
                { skin: TreeOrnamentSkin; x: number; y: number; wish: string },
                { status: string; isNew: boolean; ornament: TreeOrnament }
            >(functions, 'placeTreeOrnament');

            const res = await placeFn({
                skin: draftSkin,
                x: draftX,
                y: draftY,
                wish: draftWish
            });

            const saved = res.data.ornament;
            const existsIdx = ornaments.findIndex((o) => o.uid === saved.uid);
            const normalized: TreeOrnament = {
                ...saved,
                createdAt: existsIdx >= 0 ? ornaments[existsIdx].createdAt : saved.updatedAt
            };

            ornaments = [normalized, ...ornaments.filter((o) => o.uid !== saved.uid)];
            placingMode = false;
            selectedUid = saved.uid;
            playOrnamentHang();
        } catch (err: unknown) {
            const message =
                err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
                    ? err.message
                    : $t('newyear_tree.save_error');
            modal.error($t('ui.error'), message);
        } finally {
            isSubmitting = false;
        }
    }

    function confirmRemoveOrnament(target: TreeOrnament) {
        if (isRemoving) return;
        const isOwn = target.uid === effectiveUid;
        modal.confirm(
            $t('newyear_tree.remove_confirm_title'),
            isOwn
                ? $t('newyear_tree.remove_confirm_own')
                : $t('newyear_tree.remove_confirm_admin', { values: { username: target.username } }),
            () => {
                void executeRemoveOrnament(target);
            }
        );
    }

    async function executeRemoveOrnament(target: TreeOrnament) {
        if (data.isDemo) {
            ornaments = ornaments.filter((o) => o.uid !== target.uid);
            if (selectedUid === target.uid) selectedUid = null;
            return;
        }

        isRemoving = true;
        try {
            const removeFn = httpsCallable<{ targetUid: string }, { status: string; removed: boolean }>(
                functions,
                'removeTreeOrnament'
            );
            await removeFn({ targetUid: target.uid });
            ornaments = ornaments.filter((o) => o.uid !== target.uid);
            if (selectedUid === target.uid) selectedUid = null;
        } catch (err: unknown) {
            const message =
                err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
                    ? err.message
                    : $t('newyear_tree.remove_error');
            modal.error($t('ui.error'), message);
        } finally {
            isRemoving = false;
        }
    }

    function openReportModal(target: TreeOrnament) {
        if (!$userStore.user && !data.isDemo) {
            modal.info($t('newyear_tree.auth_needed_title'), $t('newyear_tree.auth_needed_body'));
            return;
        }

        const options = [
            { id: 'spam', label: $t('newyear_tree.report_reasons.spam') },
            { id: 'insult', label: $t('newyear_tree.report_reasons.insult') },
            { id: 'nsfw', label: $t('newyear_tree.report_reasons.nsfw') },
            { id: 'other', label: $t('newyear_tree.report_reasons.other') }
        ];

        modal.report(
            $t('newyear_tree.report_title'),
            $t('newyear_tree.report_desc', { values: { username: target.username } }),
            options,
            async (reason) => {
                if (data.isDemo) {
                    modal.close();
                    modal.success($t('ui.success'), $t('newyear_tree.report_sent'));
                    return;
                }
                try {
                    const reportFn = httpsCallable(functions, 'reportContent');
                    await reportFn({
                        type: 'tree_ornament',
                        reportedContentId: target.uid,
                        profileOwnerUid: target.uid,
                        reportedUserUid: target.uid,
                        reportedUsername: target.username,
                        reporterUsername: $userStore.user?.username ?? null,
                        reason
                    });
                    modal.close();
                    modal.success($t('ui.success'), $t('newyear_tree.report_sent'));
                } catch (err: unknown) {
                    modal.close();
                    const msg =
                        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
                            ? err.message
                            : $t('newyear_tree.report_error');
                    modal.error($t('ui.error'), msg);
                }
            }
        );
    }
</script>

<svelte:window on:keydown={handleKeydown} />

<svelte:head>
    <title>{$t('newyear_tree.page_title')} | ProtoMap</title>
</svelte:head>

<div class="pixel-event-page">
    <!-- ── ВЕРХНИЙ ЭКРАН: ЕДИНАЯ ПИКСЕЛЬНАЯ ЗИМНЯЯ ПЛОЩАДЬ + БОЛЬШАЯ ЁЛКА ── -->
    <section class="above-ground-section">
        <div class="canvas-fill">
            <PixelTreeCanvas
                {ornaments}
                {selectedUid}
                myUid={effectiveUid}
                {isAdmin}
                isLoggedIn={Boolean($userStore.user) || data.isDemo}
                {showLabels}
                {placingMode}
                {draftX}
                {draftY}
                {draftSkin}
                on:select={(e) => { selectedUid = e.detail ? e.detail.uid : null; }}
                on:pickPoint={handlePickPoint}
                on:editMine={() => openEditor()}
                on:removeOrnament={(e) => confirmRemoveOrnament(e.detail)}
                on:reportOrnament={(e) => openReportModal(e.detail)}
            />
        </div>

        <!-- Компактный верхний HUD поверх звёздного неба (без дублирования кнопок) -->
        <header class="px-hud-top">
            <div class="hud-left">
                <div class="title-banner">
                    <PixelUiIcon name="star" size={18} />
                    <h1 class="px-title">{$t('newyear_tree.page_title')}</h1>
                    <PixelUiIcon name="star" size={18} />
                </div>
            </div>

            <div class="hud-right">
                <PixelMusicPlayer />

                {#if placingMode}
                    <button type="button" class="px-btn danger" on:click={cancelEditor}>
                        {$t('ui.cancel')}
                    </button>
                {:else if myOrnament}
                    <button type="button" class="px-btn gold" on:click={() => openEditor()}>
                        <PixelUiIcon name="ornament" size={15} />
                        <span>{$t('newyear_tree.btn_edit_mine')}</span>
                    </button>
                    <button
                        type="button"
                        class="px-btn"
                        on:click={() => myOrnament && focusOrnament(myOrnament)}
                    >
                        {$t('newyear_tree.btn_find_mine')}
                    </button>
                {/if}

                {#if caseTokens > 0 && !placingMode && myOrnament}
                    <button type="button" class="px-btn" on:click={openCaseModal}>
                        <PixelUiIcon name="gift" size={15} />
                        <span>{$t('newyear_tree.case.hud_btn', { values: { count: caseTokens } })}</span>
                    </button>
                {/if}

                <button
                    type="button"
                    class="px-btn"
                    class:active={showLabels}
                    on:click={() => { showLabels = !showLabels; }}
                >
                    <PixelUiIcon name="tag" size={14} />
                    <span>{$t('newyear_tree.toggle_labels')}</span>
                </button>

                <button
                    type="button"
                    class="px-btn"
                    class:active={drawerOpen}
                    on:click={() => { drawerOpen = !drawerOpen; }}
                >
                    <PixelUiIcon name="users" size={14} />
                    <span>{$t('newyear_tree.btn_participants')}</span>
                    <span class="px-badge">{ornaments.length}</span>
                </button>
            </div>
        </header>

        <!-- Нижняя зона действий на площади: главная кнопка «Повесить игрушку» + стилизованный указатель календаря -->
        {#if !placingMode}
            <div class="bottom-actions-stack" class:hide-desktop-on-select={Boolean(selectedUid)}>
                {#if !myOrnament}
                    <div class="hero-cta-row">
                        <button
                            type="button"
                            class="hero-hang-btn"
                            on:click={() => (unlockedSet.size === 0 ? openCaseModal() : openEditor())}
                        >
                            <PixelUiIcon name="ornament" size={22} />
                            <span>{$t('newyear_tree.btn_hang_ornament')}</span>
                        </button>

                        {#if unlockedSet.size > 0 && caseTokens > 0}
                            <button type="button" class="px-btn" on:click={openCaseModal}>
                                <PixelUiIcon name="gift" size={15} />
                                <span>{$t('newyear_tree.case.hud_btn', { values: { count: caseTokens } })}</span>
                            </button>
                        {/if}
                    </div>
                {/if}

                <button type="button" class="calendar-signpost-btn" on:click={scrollToCalendar}>
                    <span class="sign-rivet left" aria-hidden="true"></span>
                    <PixelUiIcon name="gift" size={17} />
                    <span>{$t('newyear_tree.advent.title')}</span>
                    {#if availableAdventCount > 0}
                        <span class="sign-alert">{availableAdventCount}</span>
                    {/if}
                    <span class="sign-rivet right" aria-hidden="true"></span>
                </button>
            </div>
        {/if}

        <!-- Удобная нижняя панель размещения игрушки (показывается только в режиме украшения) -->
        {#if placingMode}
            <div class="placement-dock" transition:fly={{ y: 20, duration: 160 }}>
                <span class="dock-pip tl" aria-hidden="true"></span>
                <span class="dock-pip tr" aria-hidden="true"></span>
                <span class="dock-pip bl" aria-hidden="true"></span>
                <span class="dock-pip br" aria-hidden="true"></span>

                <div class="dock-top-bar">
                    <span class="dock-owned-label">
                        {$t('newyear_tree.collection_label', {
                            values: { owned: unlockedSet.size, total: ORNAMENT_CATALOG.length }
                        })}
                    </span>
                    <button
                        type="button"
                        class="px-btn small"
                        class:gold={caseTokens > 0}
                        on:click={openCaseModal}
                    >
                        <PixelUiIcon name="gift" size={14} />
                        <span>{$t('newyear_tree.advent.cases_count', { values: { count: caseTokens } })}</span>
                    </button>
                </div>

                <div class="skins-strip">
                    {#each ORNAMENT_CATALOG as item (item.id)}
                        {@const isOwned = unlockedSet.has(item.id)}
                        {@const rStyle = RARITY_STYLE[item.rarity]}
                        <button
                            type="button"
                            class="skin-slot"
                            class:active={draftSkin === item.id}
                            class:locked={!isOwned}
                            disabled={!isOwned}
                            style={isOwned ? `border-bottom-color: ${rStyle.border};` : ''}
                            title={isOwned
                                ? $t(item.i18nKey)
                                : item.adventOnly
                                    ? $t('newyear_tree.advent_locked_hint')
                                    : $t('newyear_tree.case.locked_hint')}
                            on:click={() => { draftSkin = item.id; }}
                        >
                            <PixelOrnamentIcon skin={item.id} size={26} />
                            {#if !isOwned}
                                <span class="lock-dot" aria-hidden="true">
                                    <PixelUiIcon name="lock" size={10} />
                                </span>
                            {/if}
                        </button>
                    {/each}
                </div>

                <div class="dock-row">
                    <div class="wish-field-wrap">
                        <input
                            type="text"
                            bind:value={draftWish}
                            maxlength={WISH_MAX_LENGTH}
                            placeholder={$t('newyear_tree.wish_placeholder')}
                            class="px-input"
                        />
                        <span class="wish-counter">{draftWish.trim().length}/{WISH_MAX_LENGTH}</span>
                    </div>

                    <div class="dock-btns">
                        <button type="button" class="px-btn" on:click={pickRandomBranch}>
                            <PixelUiIcon name="dice" size={14} />
                            <span>{$t('newyear_tree.btn_random_branch')}</span>
                        </button>
                        <button
                            type="button"
                            class="px-btn gold"
                            disabled={isSubmitting}
                            on:click={saveOrnament}
                        >
                            {isSubmitting ? $t('ui.loading') : $t('newyear_tree.btn_confirm_hang')}
                        </button>
                    </div>
                </div>
            </div>
        {/if}

        <!-- Мягкий пиксельный спуск удалён — заменена на стилизованную вывеску выше -->
    </section>

    <!-- ── ПОДЗЕМНЫЙ УРОВЕНЬ: БЕСШОВНЫЙ СПУСК ПОД ЁЛКУ К НОВОГОДНЕМУ КАЛЕНДАРЮ ── -->
    <section class="underground-section" bind:this={undergroundEl}>
        <PixelUndergroundBackdrop />
        <PixelAdventCalendar
            {claimedDays}
            {currentAdventDay}
            {caseTokens}
            unlockedCount={unlockedSet.size}
            {claimingDay}
            on:claimDay={handleClaimAdventDay}
            on:openCase={openCaseModal}
        />
    </section>
</div>

<!-- 16-bit модальное окно открытия новогоднего кейса с рулеткой -->
<PixelCaseModal
    open={caseModalOpen}
    {caseTokens}
    isRolling={isRollingCase}
    onRequestRoll={requestCaseRoll}
    on:close={() => { caseModalOpen = false; }}
    on:hangWon={(e) => {
        caseModalOpen = false;
        openEditor(e.detail);
    }}
/>

<!-- Выдвижная 16-bit RPG панель участников (порталится в body поверх кнопки чата) -->
{#if drawerOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
    <div
        class="drawer-backdrop"
        use:portal
        transition:fade={{ duration: 140 }}
        on:click={() => { drawerOpen = false; }}
    ></div>

    <aside
        class="participants-drawer"
        use:portal
        aria-label={$t('newyear_tree.btn_participants')}
        transition:fly={{ x: 360, duration: 180 }}
    >
        <div class="drawer-head">
            <div class="drawer-title-row">
                <PixelUiIcon name="users" size={16} />
                <span class="drawer-title">{$t('newyear_tree.btn_participants')}</span>
                <span class="px-badge">{ornaments.length}</span>
            </div>
            <button
                type="button"
                class="drawer-close"
                aria-label={$t('modal.close')}
                on:click={() => { drawerOpen = false; }}
            >
                <PixelUiIcon name="close" size={12} />
            </button>
        </div>

        <div class="drawer-search-wrap">
            <div class="search-box">
                <PixelUiIcon name="search" size={14} />
                <input
                    type="search"
                    bind:value={searchQuery}
                    placeholder={$t('newyear_tree.search_placeholder')}
                    class="px-search"
                />
            </div>
        </div>

        <div class="drawer-list">
            {#if filteredOrnaments.length === 0}
                <div class="empty-row">
                    {ornaments.length === 0
                        ? $t('newyear_tree.empty_tree')
                        : $t('newyear_tree.search_empty')}
                </div>
            {:else}
                {#each filteredOrnaments as item (item.uid)}
                    <button
                        type="button"
                        class="participant-row"
                        class:selected={selectedUid === item.uid}
                        on:click={() => focusOrnament(item)}
                    >
                        <div class="row-left">
                            <div class="avatar-wrapper row-avatar-frame {item.equipped_frame || ''}">
                                <img src={getAvatar(item)} alt={item.username} class="row-avatar" />
                            </div>
                            <div class="row-text">
                                <span class="row-name">{item.username}</span>
                                {#if item.wish}
                                    <span class="row-wish">{item.wish}</span>
                                {:else}
                                    <span class="row-skin-sub">
                                        {$t(ORNAMENT_BY_ID[item.skin]?.i18nKey ?? 'newyear_tree.skins.ball_ruby')}
                                    </span>
                                {/if}
                            </div>
                        </div>

                        <PixelOrnamentIcon skin={item.skin} size={26} />
                    </button>
                {/each}
            {/if}
        </div>
    </aside>
{/if}

<style>
    .pixel-event-page {
        position: relative;
        width: 100%;
        font-family: 'PixCyrillic', monospace;
        color: #f1f5f9;
        background: #0d1220;
        overflow-x: clip;
    }

    /* ── ВЕРХНИЙ ЭКРАН 100vh: СЦЕНА + HUD ── */
    .above-ground-section {
        position: relative;
        width: 100%;
        height: calc(100vh - 68px);
        min-height: 620px;
        overflow: hidden;
        background: #050a18;
    }

    .canvas-fill {
        position: absolute;
        inset: 0;
        z-index: 1;
    }

    /* Верхний HUD парит прямо в небе на десктопе, не отнимая высоту у ёлки */
    .px-hud-top {
        position: relative;
        z-index: 12;
        width: 100%;
        max-width: 1400px;
        margin: 0 auto;
        padding: 10px clamp(10px, 2vw, 24px) 0;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
        pointer-events: none;
        box-sizing: border-box;
    }

    .hud-left,
    .hud-right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        pointer-events: auto;
    }

    @media (max-width: 980px) {
        .px-hud-top {
            justify-content: center;
        }
        .hud-left,
        .hud-right {
            justify-content: center;
        }
    }

    .title-banner {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 5px 12px;
        background: rgba(10, 20, 38, 0.9);
        border: 2px solid #eab308;
        box-shadow:
            inset 0 2px 0 #2b3f66,
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.5);
    }

    .px-title {
        margin: 0;
        font-family: 'PixCyrillic', monospace;
        font-size: clamp(20px, 2.2vw, 26px);
        line-height: 1;
        letter-spacing: 0.04em;
        color: #fef08a !important;
        text-shadow:
            2px 2px 0 #78350f,
            3px 3px 0 #050912 !important;
    }

    .px-count-chip {
        padding: 5px 10px;
        background: rgba(11, 21, 40, 0.88);
        border: 2px solid #2b4470;
        box-shadow:
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.45);
        font-size: 16px;
        color: #bae6fd;
        line-height: 1.1;
    }

    /* ── 16-bit RPG кнопки ── */
    .px-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 11px;
        background: #172947;
        border: 2px solid #3c5f96;
        box-shadow:
            inset 0 2px 0 #2d4c7c,
            inset 0 -2px 0 #0b1426,
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.45);
        color: #e2e8f0;
        font-family: 'PixCyrillic', monospace;
        font-size: 16px;
        line-height: 1.05;
        cursor: pointer;
        white-space: nowrap;
    }
    .px-btn.small {
        padding: 4px 10px;
        font-size: 15px;
    }
    .px-btn:hover:not(:disabled) {
        background: #223b66;
        border-color: #60a5fa;
        color: #ffffff;
    }
    .px-btn:active:not(:disabled) {
        transform: translateY(2px);
    }
    .px-btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
    }

    .px-btn.gold {
        background: #d99708;
        border-color: #fde047;
        box-shadow:
            inset 0 2px 0 #fef08a,
            inset 0 -2px 0 #854d0e,
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.5);
        color: #1c1003;
    }
    .px-btn.gold:hover:not(:disabled) {
        background: #eab308;
        border-color: #fef9c3;
        color: #1c1003;
    }

    .px-btn.active {
        background: #0e4a6b;
        border-color: #38bdf8;
        color: #e0f2fe;
    }

    .px-btn.danger {
        background: #7f1d1d;
        border-color: #f87171;
        color: #fee2e2;
    }

    .px-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        padding: 0 5px;
        background: #081121;
        border: 1px solid #35558a;
        color: #fde047;
        font-size: 14px;
        line-height: 1.15;
    }
    .px-badge.alert {
        background: #dc2626;
        border-color: #fca5a5;
        color: #ffffff;
    }

    /* ── НИЖНИЙ БЛОК ДЕЙСТВИЙ: КНОПКА «ПОВЕСИТЬ ИГРУШКУ» + ВЫВЕСКА «НОВОГОДНИЙ КАЛЕНДАРЬ» ── */
    .bottom-actions-stack {
        position: absolute;
        left: 50%;
        bottom: 12px;
        transform: translateX(-50%);
        z-index: 14;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 9px;
        width: max-content;
        max-width: calc(100% - 24px);
    }

    .hero-cta-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }

    .hero-hang-btn {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 12px 26px;
        background: #eab308;
        border: 3px solid #fef08a;
        box-shadow:
            inset 0 3px 0 #fef9c3,
            inset 0 -4px 0 #9a5b06,
            0 0 0 3px #050912,
            0 7px 0 rgba(0, 0, 0, 0.6);
        color: #1c1003;
        font-family: 'PixCyrillic', monospace;
        font-size: clamp(19px, 2.2vw, 24px);
        line-height: 1;
        letter-spacing: 0.02em;
        cursor: pointer;
    }
    .hero-hang-btn:hover {
        background: #facc15;
        transform: translateY(-2px);
    }
    .hero-hang-btn:active {
        transform: translateY(3px);
        box-shadow:
            inset 0 2px 0 #9a5b06,
            0 0 0 3px #050912,
            0 3px 0 rgba(0, 0, 0, 0.6);
    }

    /* Стилизованная резная деревянная 16-bit табличка-кнопка «Новогодний календарь» (без стрелочек) */
    .calendar-signpost-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        padding: 7px 18px;
        background: #4e2a1b;
        border: 2px solid #eab308;
        box-shadow:
            inset 0 2px 0 #7a452d,
            inset 0 -3px 0 #26120b,
            0 0 0 2px #12080c,
            0 4px 0 rgba(0, 0, 0, 0.55);
        color: #fef3c7;
        font-family: 'PixCyrillic', monospace;
        font-size: 17px;
        line-height: 1;
        letter-spacing: 0.03em;
        cursor: pointer;
        white-space: nowrap;
    }
    .calendar-signpost-btn:hover {
        background: #663824;
        border-color: #fef08a;
        color: #ffffff;
        transform: translateY(-1px);
    }
    .calendar-signpost-btn:active {
        transform: translateY(2px);
    }

    .sign-rivet {
        width: 4px;
        height: 4px;
        background: #facc15;
        box-shadow: 0 1px 0 #26120b;
        flex-shrink: 0;
    }

    .sign-alert {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 19px;
        padding: 0 5px;
        background: #dc2626;
        border: 2px solid #fca5a5;
        color: #ffffff;
        font-size: 14px;
        line-height: 1;
    }

    /* ── Нижняя панель выбора ветки и открытой игрушки ── */
    .placement-dock {
        position: absolute;
        left: 50%;
        bottom: 12px;
        transform: translateX(-50%);
        z-index: 20;
        width: min(820px, calc(100% - 24px));
        padding: 10px 12px;
        background: rgba(13, 25, 45, 0.96);
        border: 3px solid #eab308;
        box-shadow:
            inset 0 0 0 2px #1e3357,
            0 0 0 3px #050912,
            0 8px 0 rgba(0, 0, 0, 0.65);
        box-sizing: border-box;
    }

    .dock-pip {
        position: absolute;
        width: 4px;
        height: 4px;
        background: #fef08a;
        pointer-events: none;
    }
    .dock-pip.tl { top: 4px; left: 4px; }
    .dock-pip.tr { top: 4px; right: 4px; }
    .dock-pip.bl { bottom: 4px; left: 4px; }
    .dock-pip.br { bottom: 4px; right: 4px; }

    .dock-top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
    }
    .dock-owned-label {
        font-size: 16px;
        color: #bae6fd;
    }

    .skins-strip {
        display: grid;
        grid-template-columns: repeat(14, minmax(0, 1fr));
        gap: 4px;
        margin-bottom: 9px;
    }
    @media (max-width: 780px) {
        .skins-strip {
            grid-template-columns: repeat(7, minmax(0, 1fr));
        }
    }

    .skin-slot {
        position: relative;
        aspect-ratio: 1 / 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 3px;
        background: #081121;
        border: 2px solid #263d66;
        cursor: pointer;
    }
    .skin-slot:hover:not(:disabled) {
        background: #142644;
        border-color: #60a5fa;
    }
    .skin-slot.active {
        background: #2b230b;
        border-color: #fde047;
        box-shadow: inset 0 0 0 1px #ca8a04;
    }
    .skin-slot.locked {
        opacity: 0.34;
        cursor: not-allowed;
        filter: grayscale(0.85);
    }
    .lock-dot {
        position: absolute;
        bottom: 1px;
        right: 1px;
    }

    .dock-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }
    .wish-field-wrap {
        position: relative;
        flex: 1 1 240px;
    }
    .px-input {
        width: 100%;
        padding: 7px 54px 7px 10px;
        background: #070e1c;
        border: 2px solid #2b4470;
        color: #f8fafc;
        font-family: 'PixCyrillic', monospace;
        font-size: 17px;
        box-sizing: border-box;
    }
    .px-input::placeholder {
        color: #64748b;
    }
    .px-input:focus {
        outline: none;
        border-color: #facc15;
    }
    .wish-counter {
        position: absolute;
        right: 8px;
        top: 50%;
        transform: translateY(-50%);
        font-size: 14px;
        color: #64748b;
        pointer-events: none;
    }

    .dock-btns {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

    /* ── ПОДЗЕМНЫЙ УРОВЕНЬ ── */
    .underground-section {
        position: relative;
        width: 100%;
        min-height: 680px;
        overflow: hidden;
        background: #0d1220;
        scroll-margin-top: 70px;
    }

    .bottom-actions-stack.hide-desktop-on-select {
        display: none;
    }

    /* ── МОБИЛЬНАЯ АДАПТАЦИЯ (<= 760px): три чистых блока без перекрытия ёлки и игрушек ── */
    @media (max-width: 760px) {
        .above-ground-section {
            height: auto;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: visible;
        }

        .px-hud-top {
            order: 1;
            padding: 8px 10px 6px;
            gap: 6px;
            background: #050a18;
            border-bottom: 1px solid #0d1a33;
            pointer-events: auto;
        }

        .hud-left,
        .hud-right {
            gap: 6px;
        }

        .title-banner {
            padding: 4px 10px;
            gap: 6px;
        }

        .px-title {
            font-size: 19px;
        }

        .px-btn {
            padding: 5px 9px;
            font-size: 14px;
            gap: 5px;
        }

        .canvas-fill {
            position: relative;
            inset: auto;
            order: 2;
            width: 100%;
            height: clamp(390px, 56dvh, 510px);
            z-index: 1;
        }

        .bottom-actions-stack,
        .bottom-actions-stack.hide-desktop-on-select {
            position: relative;
            left: auto;
            bottom: auto;
            transform: none;
            order: 3;
            display: flex;
            width: 100%;
            max-width: 100%;
            padding: 12px 12px 16px;
            box-sizing: border-box;
            background: linear-gradient(180deg, #49709c 0%, #37577c 100%);
            border-top: 2px solid #77a2cb;
            gap: 10px;
        }

        .hero-hang-btn {
            width: 100%;
            max-width: 340px;
            justify-content: center;
            padding: 11px 18px;
            font-size: 19px;
        }

        .calendar-signpost-btn {
            font-size: 15px;
            padding: 7px 14px;
        }

        .placement-dock {
            position: relative;
            left: auto;
            bottom: auto;
            transform: none;
            order: 3;
            width: 100%;
            max-width: 100%;
            border-left: none;
            border-right: none;
            box-shadow: inset 0 2px 0 #1e3357;
            padding: 10px 10px 14px;
        }

        /* На мобильных слоты игрушек идут одной удобной горизонтальной лентой,
           чтобы вся ёлка оставалась видимой сверху во время выбора ветки */
        .skins-strip {
            display: flex;
            overflow-x: auto;
            gap: 6px;
            padding-bottom: 6px;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: thin;
        }

        .skin-slot {
            flex: 0 0 44px;
            width: 44px;
            height: 44px;
            aspect-ratio: auto;
        }

        .dock-row {
            flex-direction: column;
            align-items: stretch;
        }

        .wish-field-wrap {
            flex: none;
            width: 100%;
        }

        .dock-btns {
            width: 100%;
            justify-content: space-between;
        }

        .dock-btns .px-btn {
            flex: 1 1 0;
            justify-content: center;
            padding: 8px 10px;
            font-size: 15px;
        }
    }

    /* ── Выдвижная панель участников ── */
    .drawer-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(3, 7, 16, 0.72);
        z-index: 1200;
    }

    .participants-drawer {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: min(390px, 100vw);
        background: #0c172a;
        border-left: 3px solid #eab308;
        box-shadow:
            inset 2px 0 0 #1e3357,
            -8px 0 0 rgba(4, 8, 17, 0.7);
        z-index: 1205;
        display: flex;
        flex-direction: column;
        font-family: 'PixCyrillic', monospace;
    }

    .drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px;
        background: #10203b;
        border-bottom: 2px solid #263f6b;
    }

    .drawer-title-row {
        display: flex;
        align-items: center;
        gap: 9px;
        color: #fef08a;
    }

    .drawer-title {
        font-size: 20px;
        letter-spacing: 0.03em;
    }

    .drawer-close {
        width: 26px;
        height: 26px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #192d4e;
        border: 2px solid #3c5f96;
        color: #cbd5e1;
        cursor: pointer;
    }
    .drawer-close:hover {
        background: #991b1b;
        border-color: #f87171;
        color: #ffffff;
    }

    .drawer-search-wrap {
        padding: 10px 14px;
        border-bottom: 2px solid #1b2f52;
    }

    .search-box {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 10px;
        background: #070e1c;
        border: 2px solid #2b4470;
        color: #64748b;
    }
    .search-box:focus-within {
        border-color: #38bdf8;
        color: #38bdf8;
    }

    .px-search {
        width: 100%;
        padding: 7px 0;
        background: transparent;
        border: none;
        color: #f8fafc;
        font-family: 'PixCyrillic', monospace;
        font-size: 16px;
    }
    .px-search::placeholder {
        color: #64748b;
    }
    .px-search:focus {
        outline: none;
    }

    .drawer-list {
        flex: 1 1 auto;
        overflow-y: auto;
        padding-bottom: 88px;
    }

    .empty-row {
        padding: 2rem 1rem;
        text-align: center;
        color: #64748b;
        font-size: 17px;
    }

    .participant-row {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 14px;
        background: transparent;
        border: none;
        border-bottom: 2px solid #152542;
        color: inherit;
        text-align: left;
        cursor: pointer;
    }
    .participant-row:hover {
        background: #132542;
    }
    .participant-row.selected {
        background: #23200f;
        border-bottom-color: #ca8a04;
    }

    .row-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1;
    }
    .row-avatar-frame {
        width: 34px;
        height: 34px;
        position: relative;
        border-radius: 50%;
        flex-shrink: 0;
        margin: 4px;
    }
    .row-avatar {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        display: block;
        background: #13223b;
    }
    .row-text {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }
    .row-name {
        font-size: 17px;
        color: #fef08a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .row-wish {
        font-size: 15px;
        color: #cbd5e1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .row-skin-sub {
        font-size: 14px;
        color: #7dd3fc;
    }
</style>
