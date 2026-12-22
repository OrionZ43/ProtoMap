/**
 * Переносит оверлей/модалку напрямую в document.body, чтобы он не застревал
 * внутри локальных stacking contexts (overflow: hidden, z-index: 1 / z-20)
 * и всегда перекрывал подземный календарь и плавающую кнопку чата.
 */
export function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
        destroy() {
            node.remove();
        }
    };
}
