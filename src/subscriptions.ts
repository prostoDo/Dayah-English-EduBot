import type { Bot } from "grammy";
import type { BotContext, Channel, FailedChannelCheck, SubscriptionCheckResult, SubscriptionFailureReason } from "./types.js";

const ACTIVE_MEMBER_STATUSES = new Set(["creator", "administrator", "member"]);

export async function checkSubscriptions(
  bot: Bot<BotContext>,
  userId: number,
  channels: Channel[],
): Promise<SubscriptionCheckResult> {
  const missingChannels: Channel[] = [];
  const failedChannels: FailedChannelCheck[] = [];

  for (const channel of channels) {
    try {
      const member = await bot.api.getChatMember(channel.chatId, userId);

      if (!ACTIVE_MEMBER_STATUSES.has(member.status)) {
        missingChannels.push(channel);
      }
    } catch (error) {
      const failedCheck = buildFailedChannelCheck(channel, error);
      failedChannels.push(failedCheck);
      console.error(
        `Failed to check subscription for "${channel.title}" (${channel.chatId}): ${failedCheck.message}`,
      );
    }
  }

  return { missingChannels, failedChannels };
}

function getErrorDescription(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function buildFailedChannelCheck(channel: Channel, error: unknown): FailedChannelCheck {
  const message = getErrorDescription(error);

  return {
    channel,
    reason: getFailureReason(message),
    message,
  };
}

function getFailureReason(message: string): SubscriptionFailureReason {
  const normalizedMessage = message.toLowerCase();

  if (normalizedMessage.includes("member list is inaccessible")) {
    return "member_list_inaccessible";
  }

  if (normalizedMessage.includes("chat not found")) {
    return "chat_not_found";
  }

  return "unknown";
}
