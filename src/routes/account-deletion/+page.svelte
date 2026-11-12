<script lang="ts">
    // Публичная страница удаления аккаунта. Нужна Google Play (ссылка, по которой
    // можно запросить удаление, не устанавливая приложение) и людям без доступа к
    // аккаунту. Открыта без входа и в обход шлюза согласия (CONSENT_GATE_EXEMPT в
    // +layout.server.ts). Тексты сверены с Политикой конфиденциальности v5.3
    // (разделы 8, 9.1, 9.2) и с тем, что делает functions/src/accountPurge.ts.
    import { t } from 'svelte-i18n';

    const EMAIL = 'orion.z43studios@gmail.com';
    const TELEGRAM = 'Orion_Z43';
</script>

<svelte:head>
    <title>{$t('account_deletion.page_title')} | ProtoMap</title>
    <meta name="description" content={$t('account_deletion.intro')} />
</svelte:head>

<div class="del-container cyber-panel">
    <header class="del-header">
        <h1 class="title font-display">{$t('account_deletion.page_title')}</h1>
    </header>

    <p class="intro">{$t('account_deletion.intro')}</p>

    <section class="block">
        <h2 class="block-title">{$t('account_deletion.how_title')}</h2>
        <ol class="steps">
            <li>{$t('account_deletion.how_site')}</li>
            <li>{$t('account_deletion.how_app')}</li>
        </ol>
        <p class="warn">{$t('account_deletion.how_irreversible')}</p>
        <a href="/settings/security" class="action-btn">{$t('account_deletion.open_settings')}</a>
    </section>

    <section class="block">
        <h2 class="block-title">{$t('account_deletion.noaccess_title')}</h2>
        <p>{$t('account_deletion.noaccess_text')}</p>
        <div class="contacts">
            <a class="contact" href="mailto:{EMAIL}">
                <span class="contact-label">{$t('account_deletion.noaccess_email')}</span>
                <span class="contact-value">{EMAIL}</span>
            </a>
            <a class="contact" href="https://t.me/{TELEGRAM}" target="_blank" rel="noopener noreferrer">
                <span class="contact-label">{$t('account_deletion.noaccess_tg')}</span>
                <span class="contact-value">@{TELEGRAM}</span>
            </a>
        </div>
        <p class="note">{$t('account_deletion.noaccess_tg_note')}</p>
        <p class="note">{$t('account_deletion.noaccess_deadline')}</p>
    </section>

    <section class="block">
        <h2 class="block-title">{$t('account_deletion.deleted_title')}</h2>
        <ul class="list">
            {#each [1, 2, 3, 4, 5] as i}
                <li>{$t(`account_deletion.deleted_${i}`)}</li>
            {/each}
        </ul>
    </section>

    <section class="block">
        <h2 class="block-title">{$t('account_deletion.kept_title')}</h2>
        <ul class="list">
            {#each [1, 2, 3, 4] as i}
                <li>{$t(`account_deletion.kept_${i}`)}</li>
            {/each}
        </ul>
    </section>

    <section class="block">
        <h2 class="block-title">{$t('account_deletion.formal_title')}</h2>
        <p>{$t('account_deletion.formal_text')}</p>
        <a href="/privacy-policy" class="policy-link">{$t('account_deletion.policy_link')}</a>
    </section>
</div>

<style>
    .del-container {
        max-width: 860px; margin: 3rem auto; padding: 3rem;
        background: rgba(10, 10, 15, 0.8);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        clip-path: polygon(0 20px, 20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%);
        color: #e2e8f0; line-height: 1.75; font-size: 1.05rem;
    }
    .del-header { text-align: center; margin-bottom: 1.5rem; }
    .title { font-size: 2.6rem; color: #fff; }
    .intro { text-align: center; color: #cbd5e1; max-width: 92%; margin: 0 auto 2.5rem; }

    .block { margin-bottom: 2.25rem; }
    .block-title {
        font-family: var(--font-display); font-size: 1.3rem; letter-spacing: 0.04em;
        color: var(--cyber-yellow, #fcee0a); margin-bottom: 0.9rem;
        text-shadow: 0 0 10px rgb(var(--cyber-yellow-rgb) / 0.25);
    }

    .steps, .list { padding-left: 1.4rem; display: grid; gap: 0.45rem; }
    .steps { list-style: decimal; }
    .list { list-style: disc; }
    .steps li::marker, .list li::marker { color: var(--cyber-yellow, #fcee0a); }

    .warn { margin-top: 0.9rem; color: #fca5a5; }
    .note { color: #94a3b8; font-size: 0.95rem; margin-top: 0.6rem; }

    .action-btn {
        display: inline-block; margin-top: 1rem; padding: 0.6rem 1.2rem;
        border: 1px solid var(--cyber-yellow, #fcee0a); color: var(--cyber-yellow, #fcee0a);
        font-family: var(--font-display); letter-spacing: 0.05em; text-decoration: none;
        transition: background 0.2s, color 0.2s;
    }
    .action-btn:hover { background: var(--cyber-yellow, #fcee0a); color: #0a0a0f; }

    .contacts { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin: 1rem 0 0.4rem; }
    .contact {
        display: flex; flex-direction: column; gap: 0.2rem; padding: 1rem 1.2rem;
        border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px;
        background: rgba(255, 255, 255, 0.03); text-decoration: none;
        transition: border-color 0.2s, background 0.2s;
    }
    .contact:hover { border-color: var(--cyber-yellow, #fcee0a); background: rgba(255, 255, 255, 0.05); }
    .contact-label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; }
    .contact-value { color: #fff; font-weight: 600; word-break: break-all; }

    .policy-link {
        color: var(--cyber-yellow, #fcee0a); text-decoration: none;
        border-bottom: 1px dashed currentColor;
    }

    @media (max-width: 640px) {
        .del-container { margin: 1rem; padding: 1.5rem; }
        .title { font-size: 1.9rem; }
        .contacts { grid-template-columns: 1fr; }
    }
</style>
