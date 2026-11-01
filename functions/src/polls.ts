/**
 * Опросы: серверный пересчёт счётчиков. Голос — документ
 * .../messages/{messageId}/votes/{voterUid} = { optionIds: string[], at }
 * (владелец пишет только свой — правило). На любую запись голоса триггер читает
 * все голоса и пишет на сообщение poll.counts/poll.total (server-only), чтобы
 * клиентам не читать все голоса. Чистый подсчёт — polls.logic.ts (тесты).
 *
 * Рекурсии нет: триггер правит СООБЩЕНИЕ (poll.counts), а слушает ГОЛОСА.
 * ⚠️ Поведение проверяется на эмуляторе до деплоя.
 *
 * v1 — опросы в сообщениях групп/тем (и комментариях каналов — тот же путь).
 * Посты каналов (channels/{id}/posts/{postId}) — отдельным триггером, когда
 * приложение подтвердит формат постов-опросов.
 */

import {onDocumentWritten} from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import {FIRESTORE_REGION} from "./activity/log";
import {tallyVotes} from "./polls.logic";

const db = () => admin.firestore();

export const onPollVoteWritten = onDocumentWritten(
  {
    document: "groups/{groupId}/topics/{topicId}/messages/{messageId}/votes/{voterUid}",
    region: FIRESTORE_REGION,
  },
  async (event) => {
    const {groupId, topicId, messageId} = event.params as Record<string, string>;
    const msgRef = db().doc(`groups/${groupId}/topics/${topicId}/messages/${messageId}`);
    const msgSnap = await msgRef.get();
    if (!msgSnap.exists || !msgSnap.get("poll")) return; // не опрос или сообщение удалено
    const votesSnap = await msgRef.collection("votes").get();
    const {counts, total} = tallyVotes(votesSnap.docs.map((d) => d.data()));
    await msgRef.update({"poll.counts": counts, "poll.total": total}).catch((e) => {
      console.error("[polls] не удалось обновить счётчики:", e);
    });
  },
);
